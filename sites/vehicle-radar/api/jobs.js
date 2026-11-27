// Shop-side jobs API (portal token). Estimates, approvals, work orders, invoices, recorded payments.
import { db, body, clean, noStore, rateLimit } from './_util.js';
import {
  EDITABLE, PAYABLE, PAYMENT_KINDS, PAYMENT_METHODS, TRANSITIONS,
  ensureSchema, newToken, parseCents, parseItems, parsePaymentLink, parseTaxBp, parseWhen, totals,
} from './_jobs.js';

const positiveId = (v) => /^\d+$/.test(String(v)) && Number(v) > 0 && Number(v) <= 2147483647;

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const token = clean(req.headers['x-portal-token'] || '', 80);
  if (token.length < 20) return res.status(401).json({ error: 'This link is not valid.' });
  if (!rateLimit(`jobs:${token}`, 240, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });

  try {
    const sql = db();
    await ensureSchema(sql);
    const [buyer] = await sql`SELECT id, business_name, active, payment_link, default_tax_bp FROM buyers WHERE token = ${token}`;
    if (!buyer || !buyer.active) return res.status(401).json({ error: 'This link is not active. Contact your account manager.' });

    const list = async () => {
      const [jobs, payments] = await Promise.all([
        sql`SELECT * FROM jobs WHERE buyer_id = ${buyer.id} ORDER BY created_at DESC LIMIT 500`,
        sql`SELECT * FROM job_payments WHERE buyer_id = ${buyer.id} ORDER BY received_at DESC LIMIT 5000`,
      ]);
      return jobs.map((j) => {
        const ps = payments.filter((p) => p.job_id === j.id);
        return { ...j, payments: ps, totals: totals(j, ps) };
      });
    };
    const one = async (id) => (await list()).find((j) => j.id === id);

    if (req.method === 'GET') {
      return res.status(200).json({
        settings: { payment_link: buyer.payment_link || '', default_tax_bp: buyer.default_tax_bp || 0 },
        jobs: await list(),
      });
    }

    let b;
    try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid request.' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'Invalid request.' });
    if (b.action !== 'create' && b.action !== 'settings' && !positiveId(b.id)) return res.status(400).json({ error: 'Choose a valid job.' });
    const id = Number(b.id);
    const done = async (jobId, extra = {}) => res.status(200).json({ ok: true, job: await one(jobId), ...extra });
    const gone = () => res.status(409).json({ error: 'That job changed or is not in the right stage for this step. Refresh and try again.' });

    switch (b.action) {
      case 'settings': {
        const link = parsePaymentLink(b.payment_link);
        const tax = parseTaxBp(b.default_tax_bp ?? 0);
        await sql`UPDATE buyers SET payment_link = ${link || null}, default_tax_bp = ${tax} WHERE id = ${buyer.id}`;
        return res.status(200).json({ ok: true, settings: { payment_link: link, default_tax_bp: tax } });
      }
      case 'create': {
        let lead = null;
        if (b.lead_id !== undefined && b.lead_id !== null) {
          if (!positiveId(b.lead_id)) return res.status(400).json({ error: 'Choose a valid inquiry.' });
          [lead] = await sql`SELECT id, name, phone, email, vehicle, service, coverage, company, kind FROM leads WHERE id = ${Number(b.lead_id)} AND buyer_id = ${buyer.id}`;
          if (!lead) return res.status(404).json({ error: 'That inquiry is no longer assigned to you.' });
        }
        const name = clean(b.customer_name, 120) || (lead ? (lead.kind === 'commercial' && lead.company ? lead.company : lead.name) : '');
        if (!name) return res.status(400).json({ error: 'Enter the customer name.' });
        const title = clean(b.title, 160) || (lead ? [lead.service, lead.coverage].filter(Boolean).join(' · ') : '');
        const lockKey = `vehicle-radar:job-number:${buyer.id}`;
        const [, [row]] = await sql.transaction([
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
          sql`INSERT INTO jobs (buyer_id, lead_id, number, customer_name, customer_phone, customer_email, vehicle, title, tax_bp, token)
            SELECT ${buyer.id}, ${lead?.id ?? null}, coalesce(max(number), 1000) + 1, ${name},
                   ${clean(b.customer_phone, 40) || lead?.phone || null}, ${clean(b.customer_email, 160) || lead?.email || null},
                   ${clean(b.vehicle, 160) || lead?.vehicle || null}, ${title || null}, ${buyer.default_tax_bp || 0}, ${newToken()}
            FROM jobs WHERE buyer_id = ${buyer.id}
            RETURNING id`,
        ], { isolationLevel: 'ReadCommitted' });
        return done(row.id);
      }
      case 'update': {
        const items = parseItems(b.items);
        const tax = parseTaxBp(b.tax_bp);
        const deposit = parseCents(b.deposit_cents ?? 0, { label: 'deposit' });
        const t = totals({ items, tax_bp: tax });
        if (deposit > t.total) return res.status(400).json({ error: 'Deposit cannot be more than the estimate total.' });
        const email = clean(b.customer_email, 160);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid customer email.' });
        const name = clean(b.customer_name, 120);
        if (!name) return res.status(400).json({ error: 'Enter the customer name.' });
        const [row] = await sql`UPDATE jobs SET
            customer_name = ${name}, customer_phone = ${clean(b.customer_phone, 40) || null}, customer_email = ${email || null},
            vehicle = ${clean(b.vehicle, 160) || null}, title = ${clean(b.title, 160) || null},
            items = ${JSON.stringify(items)}::jsonb, tax_bp = ${tax}, deposit_cents = ${deposit},
            notes = ${clean(b.notes, 2000) || null}, customer_notes = ${clean(b.customer_notes, 2000) || null},
            status = CASE WHEN status = 'declined' THEN 'draft' ELSE status END,
            declined_at = CASE WHEN status = 'declined' THEN NULL ELSE declined_at END,
            decline_reason = CASE WHEN status = 'declined' THEN NULL ELSE decline_reason END,
            updated_at = now()
          WHERE id = ${id} AND buyer_id = ${buyer.id} AND status = ANY(${EDITABLE}::text[])
          RETURNING id`;
        return row ? done(row.id) : gone();
      }
      case 'notes': {
        // Internal notes stay editable at every stage.
        const [row] = await sql`UPDATE jobs SET notes = ${clean(b.notes, 2000) || null}, updated_at = now()
          WHERE id = ${id} AND buyer_id = ${buyer.id} RETURNING id`;
        return row ? done(row.id) : gone();
      }
      case 'send': {
        const [row] = await sql`UPDATE jobs SET status = 'sent', sent_at = coalesce(sent_at, now()), updated_at = now()
          WHERE id = ${id} AND buyer_id = ${buyer.id} AND status IN ('draft', 'sent')
            AND jsonb_array_length(items) > 0
          RETURNING id, lead_id`;
        if (!row) return res.status(409).json({ error: 'Add at least one line item and save before sending.' });
        if (row.lead_id) await sql`UPDATE leads SET buyer_status = 'quoted' WHERE id = ${row.lead_id} AND buyer_id = ${buyer.id} AND buyer_status IN ('new', 'contacted')`;
        return done(row.id);
      }
      case 'schedule': {
        const start = parseWhen(b.scheduled_at, 'start time');
        const end = parseWhen(b.scheduled_end, 'finish time');
        if (!start) return res.status(400).json({ error: 'Pick a drop-off date and time.' });
        if (end && end < start) return res.status(400).json({ error: 'Finish time must be after the start.' });
        const [row] = await sql`UPDATE jobs SET scheduled_at = ${start}, scheduled_end = ${end},
            status = CASE WHEN status = 'approved' THEN 'scheduled' ELSE status END, updated_at = now()
          WHERE id = ${id} AND buyer_id = ${buyer.id} AND status IN ('approved', 'scheduled', 'in_progress')
          RETURNING id`;
        return row ? done(row.id) : gone();
      }
      case 'start': case 'complete': case 'invoice': case 'cancel': {
        const tr = TRANSITIONS[b.action];
        if (b.action === 'cancel') {
          const job = await one(id);
          if (job && job.totals.paid > 0) return res.status(409).json({ error: 'This job has money recorded on it. Record a refund first, then cancel.' });
        }
        const [moved] = await sql`UPDATE jobs SET status = ${tr.to}, updated_at = now(),
            started_at = CASE WHEN ${tr.to} = 'in_progress' THEN coalesce(started_at, now()) ELSE started_at END,
            completed_at = CASE WHEN ${tr.to} IN ('completed', 'invoiced') THEN coalesce(completed_at, now()) ELSE completed_at END,
            invoiced_at = CASE WHEN ${tr.to} = 'invoiced' THEN now() ELSE invoiced_at END,
            canceled_at = CASE WHEN ${tr.to} = 'canceled' THEN now() ELSE canceled_at END
          WHERE id = ${id} AND buyer_id = ${buyer.id} AND status = ANY(${tr.from}::text[])
          RETURNING id`;
        if (!moved) return gone();
        if (b.action === 'invoice') await settle(sql, id, buyer.id);
        return done(moved.id);
      }
      case 'record_payment': {
        if (!PAYMENT_KINDS.includes(b.kind)) return res.status(400).json({ error: 'Choose deposit, payment or refund.' });
        if (!PAYMENT_METHODS.includes(b.method)) return res.status(400).json({ error: 'Choose how it was paid.' });
        const amount = parseCents(b.amount_cents, { min: 1, label: 'amount' });
        const job = await one(id);
        if (!job || !PAYABLE.includes(job.status)) return res.status(409).json({ error: 'Payments can be recorded once the customer approves the estimate.' });
        if (b.kind === 'refund' ? amount > job.totals.paid : amount > job.totals.balance) {
          return res.status(400).json({ error: b.kind === 'refund' ? 'Refund cannot be more than what was paid.' : 'Amount is more than the balance due.' });
        }
        const receipt = `R-${job.number}-${Date.now().toString(36).toUpperCase()}`;
        const [, [p]] = await sql.transaction([
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${'vehicle-radar:job-pay:' + id}, 0))`,
          sql`INSERT INTO job_payments (job_id, buyer_id, kind, amount_cents, method, reference, note, receipt_number)
            SELECT ${id}, ${buyer.id}, ${b.kind}, ${amount}, ${b.method}, ${clean(b.reference, 120) || null}, ${clean(b.note, 500) || null}, ${receipt}
            WHERE EXISTS (SELECT 1 FROM jobs WHERE id = ${id} AND buyer_id = ${buyer.id} AND status = ANY(${PAYABLE}::text[]))
            RETURNING receipt_number`,
        ], { isolationLevel: 'ReadCommitted' });
        if (!p) return gone();
        await settle(sql, id, buyer.id);
        return done(id, { receipt_number: p.receipt_number });
      }
      default:
        return res.status(400).json({ error: 'Unknown action.' });
    }
  } catch (e) {
    if (e instanceof RangeError) return res.status(400).json({ error: e.message });
    console.error('[jobs] request failed', e?.code || e?.name || 'unknown');
    return res.status(500).json({ error: 'Server error' });
  }
}

// Invoiced and fully paid -> paid. A refund on a paid job reopens it to invoiced.
async function settle(sql, id, buyerId) {
  const [job] = await sql`SELECT * FROM jobs WHERE id = ${id} AND buyer_id = ${buyerId}`;
  if (!job) return;
  const payments = await sql`SELECT kind, amount_cents FROM job_payments WHERE job_id = ${id}`;
  const t = totals(job, payments);
  if (job.status === 'invoiced' && t.total > 0 && t.balance <= 0) {
    await sql`UPDATE jobs SET status = 'paid', paid_at = now(), updated_at = now() WHERE id = ${id} AND status = 'invoiced'`;
  } else if (job.status === 'paid' && t.balance > 0) {
    await sql`UPDATE jobs SET status = 'invoiced', paid_at = NULL, updated_at = now() WHERE id = ${id} AND status = 'paid'`;
  }
}
