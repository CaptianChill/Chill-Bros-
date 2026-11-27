// Customer-facing estimate / invoice / receipts (private link per job). No login, no card data.
import { db, body, clean, clientIp, noStore, rateLimit } from './_util.js';
import { PAYABLE, ensureSchema, totals } from './_jobs.js';

const SHOW = ['sent', 'approved', 'declined', 'scheduled', 'in_progress', 'completed', 'invoiced', 'paid', 'canceled'];

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!rateLimit(`doc:${clientIp(req)}`, 120, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
  const token = clean(req.headers['x-doc-token'] || '', 80);
  if (token.length < 24) return res.status(404).json({ error: 'This link is not valid.' });
  try {
    const sql = db();
    await ensureSchema(sql);
    const load = async () => {
      const [job] = await sql`SELECT j.*, b.business_name, b.phone AS shop_phone, b.email AS shop_email, b.payment_link, b.active AS shop_active
        FROM jobs j JOIN buyers b ON b.id = j.buyer_id WHERE j.token = ${token}`;
      if (!job || !job.shop_active || !SHOW.includes(job.status)) return null;
      const payments = await sql`SELECT kind, amount_cents, method, receipt_number, received_at FROM job_payments WHERE job_id = ${job.id} ORDER BY received_at`;
      const t = totals(job, payments);
      const canPay = Boolean(job.payment_link) && PAYABLE.includes(job.status) && job.status !== 'paid'
        && (t.deposit_due > 0 || ['completed', 'invoiced'].includes(job.status)) && t.balance > 0;
      return {
        shop: { name: job.business_name, phone: job.shop_phone || '', email: job.shop_email || '' },
        doc: {
          number: job.number, status: job.status, title: job.title, customer_name: job.customer_name, vehicle: job.vehicle,
          items: job.items, tax_bp: job.tax_bp, customer_notes: job.customer_notes,
          sent_at: job.sent_at, approved_at: job.approved_at, approved_name: job.approved_name,
          declined_at: job.declined_at, scheduled_at: job.scheduled_at, scheduled_end: job.scheduled_end,
          completed_at: job.completed_at, invoiced_at: job.invoiced_at, paid_at: job.paid_at,
        },
        totals: t,
        payments: payments.map((p) => ({ ...p, amount_cents: Number(p.amount_cents) })),
        pay_url: canPay ? job.payment_link : null,
      };
    };

    if (req.method === 'GET') {
      const data = await load();
      return data ? res.status(200).json(data) : res.status(404).json({ error: 'This estimate is not available. Contact the shop.' });
    }

    let b;
    try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid request.' }); }
    if (b?.action === 'approve') {
      const name = clean(b.name, 120);
      if (name.length < 2) return res.status(400).json({ error: 'Type your full name to approve.' });
      if (b.agree !== true) return res.status(400).json({ error: 'Check the box to approve this estimate.' });
      const [row] = await sql`UPDATE jobs SET status = 'approved', approved_at = now(), approved_name = ${name},
          approved_ip = ${clientIp(req).slice(0, 64)}, updated_at = now()
        WHERE token = ${token} AND status = 'sent' RETURNING lead_id, buyer_id`;
      if (!row) return res.status(409).json({ error: 'This estimate was already answered or changed. Refresh the page.' });
      if (row.lead_id) await sql`UPDATE leads SET buyer_status = 'booked' WHERE id = ${row.lead_id} AND buyer_id = ${row.buyer_id} AND buyer_status <> 'lost'`;
      return res.status(200).json({ ok: true, ...(await load()) });
    }
    if (b?.action === 'decline') {
      const [row] = await sql`UPDATE jobs SET status = 'declined', declined_at = now(), decline_reason = ${clean(b.reason, 500) || null}, updated_at = now()
        WHERE token = ${token} AND status = 'sent' RETURNING id`;
      if (!row) return res.status(409).json({ error: 'This estimate was already answered or changed. Refresh the page.' });
      return res.status(200).json({ ok: true, ...(await load()) });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    console.error('[doc] request failed', e?.code || e?.name || 'unknown');
    return res.status(500).json({ error: 'Server error' });
  }
}
