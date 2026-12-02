// One-tap unsubscribe from a shop's review requests and service reminders (CAN-SPAM / TCPA opt-out).
// The link carries the customer's private estimate token (/unsubscribe?t=<token>). GET shows the shop name;
// POST records the opt-out. Job updates the customer asked for (estimates, booking, receipts) still go out.
import { db, body, clean, noStore, rateLimit, clientIp, setupPending } from './_util.js';

export default async function handler(req, res) {
  noStore(res);
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  if (!rateLimit(`unsub:${clientIp(req)}`, 30, 600000)) return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
  let token = clean(req.query?.t, 100);
  if (req.method === 'POST') { try { token = clean(body(req)?.t, 100) || token; } catch { return res.status(400).json({ error: 'Invalid request.' }); } }
  if (!/^[A-Za-z0-9_-]{32,100}$/.test(token)) return res.status(404).json({ error: 'This unsubscribe link is not valid. Call the business and ask to stop messages.' });
  try {
    const sql = db();
    const [row] = await sql`SELECT c.id, c.buyer_id, c.marketing_opt_out_at, b.business_name FROM vr_estimates e
      JOIN vr_customers c ON c.id = e.customer_id AND c.buyer_id = e.buyer_id JOIN buyers b ON b.id = e.buyer_id WHERE e.approval_token = ${token}`;
    if (!row) return res.status(404).json({ error: 'This unsubscribe link is not valid. Call the business and ask to stop messages.' });
    if (req.method === 'GET') return res.status(200).json({ business_name: row.business_name, unsubscribed: Boolean(row.marketing_opt_out_at) });
    await sql`UPDATE vr_customers SET marketing_opt_out_at = coalesce(marketing_opt_out_at, now()) WHERE id = ${row.id} AND buyer_id = ${row.buyer_id}`;
    await sql`UPDATE vr_followups SET status = 'cancelled', note = 'Customer unsubscribed.' WHERE buyer_id = ${row.buyer_id} AND status = 'scheduled'
      AND estimate_id IN (SELECT id FROM vr_estimates WHERE customer_id = ${row.id} AND buyer_id = ${row.buyer_id})`;
    return res.status(200).json({ ok: true, business_name: row.business_name });
  } catch (e) {
    if (setupPending(e)) return res.status(503).json({ error: 'Please try again shortly, or call the business and ask to stop messages.' });
    console.error('[unsubscribe]', e?.code || e?.name);
    return res.status(500).json({ error: 'Something went wrong. Please try again, or call the business and ask to stop messages.' });
  }
}
