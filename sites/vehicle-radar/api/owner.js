import crypto from 'node:crypto';
import { ensureSchema } from './_schema.js';
import { plansWithStatus, planById } from './_plans.js';
import { liveStatus, features } from './_status.js';
import { normalizeBilling, ensureBills, FOUNDING } from './_billing.js';
import { notify, buyerRow, siteUrl, BOOKEDUP_BRAND } from './_notify.js';
import { publicUrls } from './_shops.js';
import { syncPayouts, RATES } from './_commission.js';
import { db, body, clean, OWNER_LEAD_STATUSES, noStore, rateLimit, clientIp, configuredVPerformanceBuyerId, VPERFORMANCE_BUYER_NAMES } from './_util.js';

const CARD_STATUSES = ['new', 'working', 'sent', 'won', 'dead'];

const positiveId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0 && Number(value) <= 2147483647;

const missingTable = (e) => e?.code === '42P01';
// Optional workspace tables may not exist yet on a fresh database; treat them as empty.
const optional = (promise) => promise.catch((e) => { if (missingTable(e)) return []; throw e; });

// Everything about one quote request: the request itself, what the shop did with it
// (customer record, quotes with line items, visits, jobs, invoices) and the new-lead alerts it produced.
async function leadDetail(sql, id) {
  const [lead] = await sql`SELECT * FROM leads WHERE id = ${id}`;
  if (!lead) return null;
  const [reviews, customers, appointments, alerts] = await Promise.all([
    optional(sql`SELECT reviewed_at FROM vr_lead_reviews WHERE lead_id = ${id}`),
    optional(sql`SELECT id, buyer_id, name, phone, email, vehicle, created_at FROM vr_customers WHERE source_lead_id = ${id} ORDER BY id`),
    optional(sql`SELECT a.id, a.starts_at, a.duration_minutes, a.purpose, a.status FROM vr_appointments a
      WHERE a.lead_id = ${id} OR a.customer_id IN (SELECT c.id FROM vr_customers c WHERE c.source_lead_id = ${id}) ORDER BY a.starts_at DESC`),
    optional(sql`SELECT id, event, audience, channel, recipient, subject, body, status, error, created_at, sent_at FROM vr_notifications
      WHERE dedupe_key LIKE ${`lead_received:lead:${id}:%`} ORDER BY id`),
  ]);
  const customerIds = customers.map((c) => Number(c.id));
  const estimates = customerIds.length ? await optional(sql`SELECT id, buyer_id, customer_id, title, items, total_cents, deposit_cents, deposit_paid_cents,
      status, scheduling, sent_at, approved_at, approved_name, created_at FROM vr_estimates WHERE customer_id = ANY(${customerIds}::bigint[]) ORDER BY created_at DESC`) : [];
  const estimateIds = estimates.map((e) => Number(e.id));
  const jobs = estimateIds.length ? await optional(sql`SELECT j.id, j.estimate_id, j.scheduled_at, j.status, j.booked_by,
      i.id AS invoice_id, i.total_cents AS invoice_total_cents, i.paid_cents AS invoice_paid_cents, i.status AS invoice_status, i.created_at AS invoiced_at
      FROM vr_jobs j LEFT JOIN vr_invoices i ON i.job_id = j.id AND i.buyer_id = j.buyer_id
      WHERE j.estimate_id = ANY(${estimateIds}::bigint[]) ORDER BY j.scheduled_at`) : [];
  return { lead, reviewed_at: reviews[0]?.reviewed_at || null, customers, estimates, jobs, appointments, alerts };
}

const lines = (v) => clean(v, 4000).split('\n').map((s) => s.trim()).filter(Boolean);

export default async function handler(req, res) {
  noStore(res);
  const expected = process.env.ADMIN_PIN;
  if (!expected) return res.status(503).json({ error: 'Administrator access is unavailable.' });
  const supplied = req.headers['x-admin-pin'];
  const correct = typeof supplied === 'string' && crypto.timingSafeEqual(
    crypto.createHash('sha256').update(supplied).digest(),
    crypto.createHash('sha256').update(expected).digest(),
  );
  if (!correct) {
    if (!rateLimit(`owner:${clientIp(req)}`, 10, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    return res.status(401).json({ error: 'Wrong PIN' });
  }
  try {
    const sql = db();
    if (req.method === 'GET') {
      const params = new URL(req.url || '/', 'http://local').searchParams;
      // Light check used by the alert bell on every owner page: unopened quote requests only.
      if ((req.query?.alerts ?? params.get('alerts')) != null) {
        try {
          const [leads, [{ count }]] = await Promise.all([
            sql`SELECT l.id, l.kind, l.name, l.company, l.service, l.vehicle, l.phone, l.created_at, l.buyer_id FROM leads l
              WHERE NOT EXISTS (SELECT 1 FROM vr_lead_reviews r WHERE r.lead_id = l.id) ORDER BY l.created_at DESC LIMIT 20`,
            sql`SELECT count(*)::int AS count FROM leads l WHERE NOT EXISTS (SELECT 1 FROM vr_lead_reviews r WHERE r.lead_id = l.id)`,
          ]);
          return res.status(200).json({ leads, count, reviewsReady: true });
        } catch (e) {
          if (!missingTable(e)) throw e;
          const leads = await sql`SELECT id, kind, name, company, service, vehicle, phone, created_at, buyer_id FROM leads ORDER BY created_at DESC LIMIT 20`;
          return res.status(200).json({ leads, count: leads.length, reviewsReady: false });
        }
      }
      const leadParam = req.query?.lead ?? params.get('lead');
      if (leadParam != null) {
        if (!positiveId(leadParam)) return res.status(400).json({ error: 'Choose a valid quote request.' });
        const detail = await leadDetail(sql, Number(leadParam));
        return detail ? res.status(200).json(detail) : res.status(404).json({ error: 'Quote request not found.' });
      }
      // First owner sign-in after a deploy creates any missing workspace tables (idempotent, locked).
      let setupApplied = false;
      let setupError = null;
      try { setupApplied = await ensureSchema(sql); } catch (e) { setupError = { code: String(e?.code || e?.name || 'unknown').slice(0, 40), message: String(e?.message || '').slice(0, 300) }; console.error('[owner] schema setup failed', setupError.code, setupError.message); }
      const [leads, prospects, buyers, assignments] = await Promise.all([
        sql`SELECT * FROM leads ORDER BY created_at DESC LIMIT 1000`,
        sql`SELECT * FROM prospects ORDER BY score, created_at DESC LIMIT 2000`,
        sql`SELECT * FROM buyers ORDER BY created_at DESC LIMIT 500`,
        sql`SELECT * FROM assignments ORDER BY assigned_at DESC LIMIT 2000`,
      ]);
      const websiteBuyerId = configuredVPerformanceBuyerId();
      const websiteBuyer = buyers.find((buyer) => buyer.active
        && Number(buyer.id) === websiteBuyerId
        && VPERFORMANCE_BUYER_NAMES.includes(buyer.business_name.toLowerCase().replace(/[^a-z0-9]/g, '')));
      // Per-shop pipeline (customers -> estimates -> jobs -> invoices). Counts and money only, no customer details.
      let pipeline = [];
      try { pipeline = await sql`SELECT b.id AS buyer_id,
          (SELECT s.config->'setup' FROM vr_business_settings s WHERE s.buyer_id = b.id) AS setup,
          (SELECT s.config->>'plan' FROM vr_business_settings s WHERE s.buyer_id = b.id) AS plan,
          (SELECT s.config->'billing' FROM vr_business_settings s WHERE s.buyer_id = b.id) AS billing,
          (SELECT s.config->>'slug' FROM vr_business_settings s WHERE s.buyer_id = b.id) AS slug,
          (SELECT s.config->'location' FROM vr_business_settings s WHERE s.buyer_id = b.id) AS location,
          (SELECT s.config->'followups' FROM vr_business_settings s WHERE s.buyer_id = b.id) AS followups,
          (SELECT count(*)::int FROM vr_customers c WHERE c.buyer_id = b.id) AS customers,
          (SELECT count(*)::int FROM vr_estimates e WHERE e.buyer_id = b.id) AS estimates,
          (SELECT count(*)::int FROM vr_estimates e WHERE e.buyer_id = b.id AND e.status = 'approved') AS approved,
          (SELECT coalesce(sum(e.total_cents), 0)::bigint FROM vr_estimates e WHERE e.buyer_id = b.id) AS quoted_cents,
          (SELECT count(*)::int FROM vr_jobs j WHERE j.buyer_id = b.id AND j.status <> 'completed') AS open_jobs,
          (SELECT count(*)::int FROM vr_jobs j WHERE j.buyer_id = b.id AND j.status = 'completed') AS completed_jobs,
          (SELECT coalesce(sum(i.total_cents), 0)::bigint FROM vr_invoices i WHERE i.buyer_id = b.id) AS invoiced_cents,
          (SELECT coalesce(sum(i.paid_cents), 0)::bigint + (SELECT coalesce(sum(e.deposit_paid_cents), 0) FROM vr_estimates e WHERE e.buyer_id = b.id
              AND NOT EXISTS (SELECT 1 FROM vr_jobs j JOIN vr_invoices i2 ON i2.job_id = j.id WHERE j.estimate_id = e.id)) FROM vr_invoices i WHERE i.buyer_id = b.id) AS collected_cents
        FROM buyers b`; } catch (e) { if (!missingTable(e)) throw e; }
      // Which quote requests the owner has already opened. Anything else shows as NEW.
      let reviewed = [], reviewsReady = true;
      try { reviewed = (await sql`SELECT lead_id FROM vr_lead_reviews`).map((r) => Number(r.lead_id)); }
      catch (e) { if (!missingTable(e)) throw e; reviewsReady = false; }
      // BookedUp bills to shops, and follow-ups waiting to go out. Missing tables just mean nothing yet.
      const [bills, followups] = await Promise.all([
        optional(sql`SELECT id, buyer_id, kind, period, description, amount_cents, status, bill_token, due_at, created_at, paid_at, paid_method, receipt_url FROM vr_shop_bills ORDER BY created_at DESC LIMIT 500`),
        optional(sql`SELECT buyer_id, kind, status, count(*)::int AS n, min(due_at) FILTER (WHERE status = 'scheduled') AS next_due FROM vr_followups GROUP BY 1, 2, 3`),
      ]);
      // Reps and commission owed. Payout lines are created here for newly paid bills (idempotent).
      let repsReady = true;
      try { await syncPayouts(sql); } catch (e) { if (!missingTable(e)) throw e; repsReady = false; }
      const [reps, repClients, payouts] = await Promise.all([
        optional(sql`SELECT id, name, phone, email, active, created_at FROM vr_reps ORDER BY active DESC, name LIMIT 500`),
        optional(sql`SELECT buyer_id, rep_id, since FROM vr_rep_clients LIMIT 2000`),
        optional(sql`SELECT po.id, po.rep_id, po.bill_id, po.buyer_id, po.rate_bp, po.amount_cents, po.status, po.check_no, po.note, po.created_at, po.paid_at,
            sb.description AS bill_description, sb.amount_cents AS bill_cents, sb.paid_at AS bill_paid_at
          FROM vr_rep_payouts po JOIN vr_shop_bills sb ON sb.id = po.bill_id ORDER BY po.status = 'owed' DESC, po.created_at DESC LIMIT 1000`),
      ]);
      const links = Object.fromEntries(buyers.map((b) => [b.id, publicUrls(b, { slug: pipeline.find((p) => Number(p.buyer_id) === Number(b.id))?.slug })]));
      return res.status(200).json({ leads, prospects, buyers, assignments, pipeline, bills, followups, reps, repClients, payouts, repsReady, rates: RATES, links, status: liveStatus(), founding: FOUNDING, plans: plansWithStatus(features()), reviewed, reviewsReady, setupApplied, setupError, websiteRoutingReady: Boolean(websiteBuyer) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    let b;
    try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid JSON request.' }); }
    if (!b || typeof b !== 'object') return res.status(400).json({ error: 'Invalid request.' });
    const idFields = {
      set_buyer_active: ['id'], new_buyer_link: ['id'], assign_lead: ['id'],
      lead_status: ['id'], lead_note: ['id'], assign_card: ['prospect_id', 'buyer_id'],
      card_status: ['id'], card_note: ['id'], unassign_card: ['prospect_id', 'buyer_id'],
      lead_reviewed: ['id'],
    };
    if (Object.hasOwn(idFields, b.action) && idFields[b.action].some((field) => !positiveId(b[field]))) {
      return res.status(400).json({ error: 'Choose a valid record and receiving business.' });
    }
    const updated = (row) => row
      ? res.status(200).json({ ok: true })
      : res.status(404).json({ error: 'Record not found or the receiving business is inactive.' });
    switch (b.action) {
      case 'create_buyer': {
        const name = clean(b.business_name, 160);
        if (!name) return res.status(400).json({ error: 'Business name is required.' });
        const token = crypto.randomBytes(18).toString('base64url');
        const services = Array.isArray(b.services)
          ? [...new Set(b.services.map((s) => clean(s, 40)).filter(Boolean))].slice(0, 20)
          : ['PPF', 'Vinyl'];
        if (!services.length) return res.status(400).json({ error: 'Select at least one service.' });
        const email = clean(b.email, 160);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid business email.' });
        const [, [row]] = await sql.transaction([
          sql`SELECT pg_advisory_xact_lock(hashtextextended('vehicle-radar:business:' || lower(${name}::text), 0))`,
          sql`INSERT INTO buyers (business_name, contact_name, phone, email, services, token, notes)
            SELECT ${name}, ${clean(b.contact_name, 120)}, ${clean(b.phone, 40)}, ${email},
                   ${services}, ${token}, ${clean(b.notes, 1000)}
            WHERE NOT EXISTS (SELECT 1 FROM buyers WHERE lower(trim(business_name)) = lower(${name}))
            RETURNING *`,
        ], { isolationLevel: 'ReadCommitted' });
        if (!row) return res.status(409).json({ error: 'This business already has a portal. Open its existing account below.' });
        return res.status(200).json({ ok: true, buyer: row });
      }
      case 'set_buyer_active': {
        if (typeof b.active !== 'boolean') return res.status(400).json({ error: 'Choose an access status.' });
        const [row] = await sql`UPDATE buyers SET active = ${b.active} WHERE id = ${Number(b.id)} RETURNING id`;
        return updated(row);
      }
      case 'new_buyer_link': {
        const token = crypto.randomBytes(18).toString('base64url');
        const [row] = await sql`UPDATE buyers SET token = ${token} WHERE id = ${Number(b.id)} RETURNING id`;
        if (!row) return updated(row);
        return res.status(200).json({ ok: true, token });
      }
      case 'assign_lead': {
        if (b.buyer_id === null) {
          const [row] = await sql`UPDATE leads
            SET buyer_id = NULL, assigned_at = NULL, buyer_status = 'new', buyer_notes = NULL, status = 'new'
            WHERE id = ${Number(b.id)} AND buyer_id IS NOT NULL
            RETURNING id`;
          return updated(row);
        }
        if (!positiveId(b.buyer_id)) return res.status(400).json({ error: 'Choose a valid receiving business.' });
        const [row] = await sql`WITH recipient AS (
          SELECT id FROM buyers WHERE id = ${Number(b.buyer_id)} AND active FOR SHARE
        )
        UPDATE leads AS lead
          SET buyer_id = buyer.id,
              assigned_at = CASE WHEN lead.buyer_id = buyer.id THEN lead.assigned_at ELSE now() END,
              buyer_status = CASE WHEN lead.buyer_id = buyer.id THEN lead.buyer_status ELSE 'new' END,
              buyer_notes = CASE WHEN lead.buyer_id = buyer.id THEN lead.buyer_notes ELSE NULL END,
              status = CASE WHEN lead.buyer_id = buyer.id THEN lead.status ELSE 'assigned' END
          FROM recipient AS buyer WHERE lead.id = ${Number(b.id)}
          RETURNING lead.id`;
        return updated(row);
      }
      case 'lead_status': {
        if (!OWNER_LEAD_STATUSES.includes(b.status)) return res.status(400).json({ error: 'Bad status' });
        const [row] = await sql`UPDATE leads SET status = ${b.status} WHERE id = ${Number(b.id)} RETURNING id`;
        return updated(row);
      }
      case 'lead_note': {
        const [row] = await sql`UPDATE leads SET owner_notes = ${clean(b.note, 2000)} WHERE id = ${Number(b.id)} RETURNING id`;
        return updated(row);
      }
      case 'lead_reviewed': {
        const [row] = await sql`INSERT INTO vr_lead_reviews (lead_id) SELECT id FROM leads WHERE id = ${Number(b.id)}
          ON CONFLICT (lead_id) DO UPDATE SET reviewed_at = vr_lead_reviews.reviewed_at RETURNING lead_id`;
        return updated(row);
      }
      case 'leads_reviewed_all': {
        const rows = await sql`INSERT INTO vr_lead_reviews (lead_id) SELECT id FROM leads ON CONFLICT (lead_id) DO NOTHING RETURNING lead_id`;
        return res.status(200).json({ ok: true, count: rows.length });
      }
      case 'assign_card': {
        const [row] = await sql`WITH eligible AS (
          SELECT prospect.id AS prospect_id, buyer.id AS buyer_id
          FROM prospects AS prospect CROSS JOIN buyers AS buyer
          WHERE prospect.id = ${Number(b.prospect_id)} AND buyer.id = ${Number(b.buyer_id)} AND buyer.active
          FOR SHARE OF buyer
        ), delivery AS (
          INSERT INTO assignments (prospect_id, buyer_id) SELECT prospect_id, buyer_id FROM eligible
          ON CONFLICT DO NOTHING
        ), progress AS (
          UPDATE prospects SET owner_status = 'sent', updated_at = now()
          WHERE id IN (SELECT prospect_id FROM eligible) AND owner_status IN ('new', 'working')
        ) SELECT prospect_id FROM eligible`;
        return updated(row);
      }
      case 'card_status': {
        if (!CARD_STATUSES.includes(b.status)) return res.status(400).json({ error: 'Bad status' });
        const [row] = await sql`UPDATE prospects SET owner_status = ${b.status}, updated_at = now() WHERE id = ${Number(b.id)} RETURNING id`;
        return updated(row);
      }
      case 'card_note': {
        const [row] = await sql`UPDATE prospects SET owner_notes = ${clean(b.note, 2000)}, updated_at = now() WHERE id = ${Number(b.id)} RETURNING id`;
        return updated(row);
      }
      case 'unassign_card': {
        const [row] = await sql`DELETE FROM assignments WHERE prospect_id = ${Number(b.prospect_id)} AND buyer_id = ${Number(b.buyer_id)} RETURNING id`;
        return updated(row);
      }
      case 'create_card': {
        const name = clean(b.name, 160);
        if (!name) return res.status(400).json({ error: 'Business name is required.' });
        const contact = lines(b.contact).map((l) => { const i = l.indexOf(':'); return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : { label: 'Info', value: l }; });
        const score = ['A', 'B', 'C'].includes(b.score) ? b.score : 'B';
        const [, [row]] = await sql.transaction([
          sql`SELECT pg_advisory_xact_lock(hashtextextended('vehicle-radar:prospect:' || lower(${name}::text), 0))`,
          sql`INSERT INTO prospects (name, score, need, type, contact, why, pitch, script, value, source_note, found_by)
          SELECT ${name}, ${score}, ${clean(b.need, 80)}, ${clean(b.type, 80)}, ${JSON.stringify(contact)}::jsonb, ${JSON.stringify(lines(b.why))}::jsonb,
                  ${JSON.stringify(lines(b.pitch))}::jsonb, ${clean(b.script, 2000)}, ${clean(b.value, 1000)},
                  ${clean(b.source_note, 300) || 'Manually added. Source and contact details have not been independently verified.'}, 'Added by owner'
          WHERE NOT EXISTS (SELECT 1 FROM prospects WHERE lower(trim(name)) = lower(${name}) AND contact = ${JSON.stringify(contact)}::jsonb) RETURNING *`
        ], { isolationLevel: 'ReadCommitted' });
        if (!row) return res.status(409).json({ error: 'This prospect already exists. Use its existing record.' });
        return res.status(200).json({ ok: true, card: row });
      }
      case 'start_billing': {
        // Turn on BookedUp billing for a shop: saves the plan and billing date, creates the setup and first plan bill, and sends the shop its bill link.
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a client.' });
        const [shop] = await sql`SELECT b.id, b.active, coalesce(s.config, '{}'::jsonb) AS config FROM buyers b LEFT JOIN vr_business_settings s ON s.buyer_id = b.id WHERE b.id = ${Number(b.id)}`;
        if (!shop) return res.status(404).json({ error: 'Client not found.' });
        if (!shop.active) return res.status(409).json({ error: 'Turn this client\'s access back on before billing them.' });
        const billing = normalizeBilling(b, { ...(shop.config.billing || {}), plan: shop.config.billing?.plan || shop.config.plan });
        if (billing.error) return res.status(400).json({ error: billing.error });
        if (billing.founding && !shop.config.billing?.founding) {
          const [{ n }] = await sql`SELECT count(*)::int AS n FROM vr_business_settings WHERE (config->'billing'->>'founding')::boolean IS TRUE`;
          if (n >= FOUNDING.limit) return res.status(409).json({ error: `All ${FOUNDING.limit} founding spots are taken.` });
        }
        const planRow = planById(billing.plan);
        await sql`INSERT INTO vr_business_settings (buyer_id, config) VALUES (${shop.id}, ${JSON.stringify({ billing, plan: billing.plan, subscription_plan: planRow.name })}::jsonb)
          ON CONFLICT (buyer_id) DO UPDATE SET config = vr_business_settings.config || EXCLUDED.config, updated_at = now()`;
        const created = await ensureBills(sql, shop.id, billing);
        if (b.notify !== false) {
          const row = await buyerRow(sql, shop.id);
          for (const bill of created) await notify(sql, 'bill_sent', { brand: BOOKEDUP_BRAND, shop: row, description: bill.description, amountCents: bill.amount_cents, link: `${siteUrl()}/bill?b=${encodeURIComponent(bill.bill_token)}` }, `bill:${bill.id}`);
        }
        return res.status(200).json({ ok: true, billing, created: created.length });
      }
      case 'pause_billing': {
        if (!positiveId(b.id) || typeof b.paused !== 'boolean') return res.status(400).json({ error: 'Choose a client.' });
        const [row] = await sql`UPDATE vr_business_settings SET config = jsonb_set(config, '{billing,paused}', ${JSON.stringify(b.paused)}::jsonb), updated_at = now()
          WHERE buyer_id = ${Number(b.id)} AND config ? 'billing' RETURNING buyer_id`;
        return updated(row);
      }
      case 'bill_paid': {
        // Paid outside BookedUp's card checkout (cash, check, Zelle...). Online card payments mark themselves paid.
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a bill.' });
        const method = ['cash', 'check', 'card', 'zelle', 'other'].includes(b.method) ? b.method : 'other';
        const [row] = await sql`UPDATE vr_shop_bills SET status = 'paid', paid_at = now(), paid_method = ${method}, note = ${clean(b.note, 300)} WHERE id = ${Number(b.id)} AND status = 'open' RETURNING id`;
        return row ? res.status(200).json({ ok: true }) : res.status(409).json({ error: 'This bill is already paid or cancelled.' });
      }
      case 'bill_void': {
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a bill.' });
        const [row] = await sql`UPDATE vr_shop_bills SET status = 'void', note = ${clean(b.note, 300) || 'Cancelled by owner'} WHERE id = ${Number(b.id)} AND status IN ('open', 'draft') RETURNING id`;
        return row ? res.status(200).json({ ok: true }) : res.status(409).json({ error: 'Only open bills can be cancelled.' });
      }
      case 'bill_resend': {
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a bill.' });
        const [bill] = await sql`SELECT * FROM vr_shop_bills WHERE id = ${Number(b.id)} AND status = 'open'`;
        if (!bill) return res.status(409).json({ error: 'Only open bills can be sent.' });
        const sent = await notify(sql, 'bill_sent', { brand: BOOKEDUP_BRAND, shop: await buyerRow(sql, bill.buyer_id), description: bill.description, amountCents: bill.amount_cents, link: `${siteUrl()}/bill?b=${encodeURIComponent(bill.bill_token)}` }, `bill:${bill.id}:${Math.floor(Date.now() / 60000)}`);
        return res.status(200).json({ ok: true, sent: sent.length, statuses: sent.map((r) => r.status) });
      }
      // ---- Needs your OK: the daily run's draft bills reach a shop only after the owner approves them.
      case 'bill_approve': {
        const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).filter(positiveId).map(Number).slice(0, 200);
        if (!ids.length) return res.status(400).json({ error: 'Choose a bill.' });
        const approved = await sql`UPDATE vr_shop_bills SET status = 'open' WHERE id = ANY(${ids}::bigint[]) AND status = 'draft' RETURNING *`;
        let sent = 0;
        for (const bill of approved) {
          const shop = await buyerRow(sql, bill.buyer_id).catch(() => null);
          if (shop) sent += (await notify(sql, 'bill_sent', { brand: BOOKEDUP_BRAND, shop, description: bill.description, amountCents: bill.amount_cents, link: `${siteUrl()}/bill?b=${encodeURIComponent(bill.bill_token)}` }, `bill:${bill.id}`)).length;
        }
        return res.status(200).json({ ok: true, approved: approved.length, sent });
      }
      case 'bill_skip': {
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a bill.' });
        const [row] = await sql`UPDATE vr_shop_bills SET status = 'void', note = ${clean(b.note, 300) || 'Skipped by owner'} WHERE id = ${Number(b.id)} AND status = 'draft' RETURNING id`;
        return row ? res.status(200).json({ ok: true }) : res.status(409).json({ error: 'This bill was already approved or skipped.' });
      }
      // ---- Reps: who brought in which client, and the checks the owner writes them.
      case 'rep_create': {
        const name = clean(b.name, 120);
        if (!name) return res.status(400).json({ error: 'Rep name is required.' });
        const email = clean(b.email, 160);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email.' });
        const [rep] = await sql`INSERT INTO vr_reps (name, phone, email) VALUES (${name}, ${clean(b.phone, 40)}, ${email}) RETURNING *`;
        return res.status(200).json({ ok: true, rep });
      }
      case 'rep_active': {
        if (!positiveId(b.id) || typeof b.active !== 'boolean') return res.status(400).json({ error: 'Choose a rep.' });
        const [row] = await sql`UPDATE vr_reps SET active = ${b.active} WHERE id = ${Number(b.id)} RETURNING id`;
        return updated(row);
      }
      case 'client_rep': {
        // Link a client to the rep who signed them. Commission counts only payments from this moment on.
        if (!positiveId(b.buyer_id)) return res.status(400).json({ error: 'Choose a client.' });
        if (b.rep_id === null) { await sql`DELETE FROM vr_rep_clients WHERE buyer_id = ${Number(b.buyer_id)}`; return res.status(200).json({ ok: true }); }
        if (!positiveId(b.rep_id)) return res.status(400).json({ error: 'Choose a rep.' });
        const [row] = await sql`INSERT INTO vr_rep_clients (buyer_id, rep_id)
          SELECT bu.id, r.id FROM buyers bu, vr_reps r WHERE bu.id = ${Number(b.buyer_id)} AND r.id = ${Number(b.rep_id)} AND r.active
          ON CONFLICT (buyer_id) DO UPDATE SET rep_id = EXCLUDED.rep_id, since = CASE WHEN vr_rep_clients.rep_id = EXCLUDED.rep_id THEN vr_rep_clients.since ELSE now() END
          RETURNING buyer_id`;
        return updated(row);
      }
      case 'payout_paid': {
        // The owner wrote the check. This only records it; the app never sends money.
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a payout.' });
        const checkNo = clean(b.check_no, 40);
        if (!checkNo) return res.status(400).json({ error: 'Enter the check number.' });
        const [row] = await sql`UPDATE vr_rep_payouts SET status = 'paid', check_no = ${checkNo}, paid_at = now() WHERE id = ${Number(b.id)} AND status = 'owed' RETURNING id`;
        return row ? res.status(200).json({ ok: true }) : res.status(409).json({ error: 'This payout is already paid or voided.' });
      }
      case 'payout_void': {
        // Clawback or correction: the line stays on record with the reason.
        if (!positiveId(b.id)) return res.status(400).json({ error: 'Choose a payout.' });
        const note = clean(b.note, 300);
        if (!note) return res.status(400).json({ error: 'Say why (for example: client cancelled within 60 days).' });
        const [row] = await sql`UPDATE vr_rep_payouts SET status = 'void', note = ${note} WHERE id = ${Number(b.id)} AND status = 'owed' RETURNING id`;
        return row ? res.status(200).json({ ok: true }) : res.status(409).json({ error: 'Only owed payouts can be voided.' });
      }
      case 'test_message': {
        const sent = await notify(sql, 'test_message', { brand: BOOKEDUP_BRAND, shop: null }, `test:${Date.now()}`);
        return res.status(200).json({ ok: true, results: sent });
      }
      default:
        return res.status(400).json({ error: 'Unknown action' });
    }
  } catch (e) {
    console.error('[owner] request failed', { code: e.code || 'unknown' });
    return res.status(500).json({ error: 'Server error' });
  }
}
