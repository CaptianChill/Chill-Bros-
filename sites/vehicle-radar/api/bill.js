// A shop's BookedUp bill, opened from its private bill link (/bill?b=<token>).
// GET shows the bill. POST {action:'pay'} opens BookedUp's Square checkout; POST {action:'check'} asks Square
// whether the payment went through (back from checkout). Square's record decides; this page never marks paid by itself.
import crypto from 'node:crypto';
import { db, body, clean, noStore, rateLimit, clientIp, setupPending } from './_util.js';
import { resolvePlatformMerchant, platformPaymentsReady, verifyMerchant, createPaymentLink, completedPaymentForOrder, squareEnv } from './_square.js';
import { applyBillPayment, paymentMatches } from './_payments.js';
import { siteUrl } from './_notify.js';

// The Terms of Service version a shop accepts before paying (terms.html carries the same version).
export const TERMS_VERSION = '2026-12-02';

export default async function handler(req, res) {
  noStore(res);
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  if (!rateLimit(`bill:${clientIp(req)}`, 60, 600000)) return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
  const token = clean(req.headers['x-bill-token'], 100);
  if (!/^[A-Za-z0-9_-]{24,100}$/.test(token)) return res.status(401).json({ error: 'Use the bill link BookedUp sent you.' });
  try {
    const sql = db();
    const [bill] = await sql`SELECT s.*,b.business_name,b.active FROM vr_shop_bills s JOIN buyers b ON b.id=s.buyer_id WHERE s.bill_token=${token}`;
    if (!bill || bill.status === 'void') return res.status(404).json({ error: 'This bill is not available. Contact BookedUp.' });
    const view = () => ({ bill: { id: bill.id, business_name: bill.business_name, description: bill.description, amount_cents: bill.amount_cents, status: bill.status, due_at: bill.due_at, paid_at: bill.paid_at, paid_method: bill.paid_method, receipt_url: bill.receipt_url, created_at: bill.created_at },
      pay: { ready: platformPaymentsReady(), mode: squareEnv() } });
    if (req.method === 'GET') return res.status(200).json(view());
    let b; try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid request.' }); }
    if (b?.action === 'check') {
      if (bill.status === 'paid') return res.status(200).json({ ok: true, paid: true });
      const merchant = await resolvePlatformMerchant();
      if (!bill.square_order_id || !merchant || merchant.merchant_id !== bill.merchant_id) return res.status(200).json({ ok: true, paid: false });
      const payment = await completedPaymentForOrder(merchant, bill.square_order_id);
      if (!payment || !paymentMatches(payment, bill)) return res.status(200).json({ ok: true, paid: false });
      await applyBillPayment(sql, bill, payment);
      return res.status(200).json({ ok: true, paid: true });
    }
    if (b?.action !== 'pay') return res.status(400).json({ error: 'Unknown action.' });
    if (bill.status !== 'open') return res.status(409).json({ error: 'This bill is already paid.' });
    const signer = clean(b.name, 120);
    if (b.agree !== true || !signer) return res.status(400).json({ error: 'Type your name and check the box to accept the BookedUp Terms of Service.' });
    await sql`UPDATE vr_shop_bills SET terms_version=${TERMS_VERSION},terms_accepted_at=now(),terms_accepted_name=${signer},terms_accepted_ip=${clientIp(req).slice(0, 64)} WHERE id=${bill.id}`
      .catch((e) => { if (e?.code === '42703') console.error('[bill] terms columns missing; run migration 008'); else throw e; });
    const merchant = await resolvePlatformMerchant();
    if (!merchant || !platformPaymentsReady()) return res.status(503).json({ error: 'Card payments for BookedUp bills are not switched on yet. No charge was made. Contact BookedUp to pay another way.' });
    if (bill.checkout_url && bill.merchant_id === merchant.merchant_id) return res.status(200).json({ ok: true, url: bill.checkout_url, mode: squareEnv() });
    if (!await verifyMerchant(merchant)) return res.status(503).json({ error: 'BookedUp\'s card account could not be verified. No charge was made.' });
    // A fresh idempotency key per merchant connection, so switching from test to live never reuses a test link.
    const key = crypto.createHash('sha256').update(`${bill.request_key}:${merchant.merchant_id}`).digest('hex').slice(0, 40);
    const link = await createPaymentLink(merchant, { key, name: `BookedUp: ${bill.description}`.slice(0, 250), amount: Number(bill.amount_cents), note: `BookedUp bill ${bill.id} for ${bill.business_name}`.slice(0, 500), redirect: `${siteUrl()}/bill?b=${encodeURIComponent(token)}&paid=1` });
    const [saved] = await sql`UPDATE vr_shop_bills SET square_order_id=${link.order_id},checkout_url=${link.url},merchant_id=${merchant.merchant_id},location_id=${merchant.location_id} WHERE id=${bill.id} AND status='open' RETURNING id`;
    if (!saved) return res.status(409).json({ error: 'This bill changed. Reload the page.' });
    return res.status(200).json({ ok: true, url: link.url, mode: squareEnv() });
  } catch (e) {
    if (setupPending(e)) return res.status(503).json({ error: 'Billing is still being set up. Please check back shortly.' });
    console.error('[bill]', e?.code || e?.name);
    return res.status(502).json({ error: 'Unable to open card checkout. Please retry; no payment was taken.' });
  }
}
