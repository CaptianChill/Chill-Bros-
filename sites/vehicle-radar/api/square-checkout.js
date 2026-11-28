import crypto from 'node:crypto';
import { db, body, clean, noStore, clientIp, rateLimit, setupPending, SETUP_PENDING_MSG } from './_util.js';
import { merchantFor, squareRequest, verifyMerchant } from './_square.js';

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!rateLimit(`checkout:${clientIp(req)}`, 30, 600000)) return res.status(429).json({ error: 'Please wait before requesting another link.' });
  let b;
  try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid JSON.' }); }
  if (!b || !['estimate','invoice'].includes(b.kind)) return res.status(400).json({ error: 'Choose an estimate or invoice.' });
  const id = Number(b.id), amount = Number(b.amount_cents);
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(amount) || amount < 1) return res.status(400).json({ error: 'Invalid record or amount.' });
  try {
    const sql = db();
    const customerToken = clean(req.headers['x-customer-token'], 100);
    const portalToken = clean(req.headers['x-portal-token'], 100);
    const [doc] = b.kind === 'estimate'
      ? await sql`SELECT e.id,e.id AS root_estimate_id,e.buyer_id,e.title,e.deposit_cents-e.deposit_paid_cents AS balance_cents,e.status FROM vr_estimates e JOIN buyers b ON b.id=e.buyer_id WHERE e.id=${id} AND b.active AND ((${customerToken}<>'' AND e.approval_token=${customerToken}) OR (${portalToken}<>'' AND b.token=${portalToken}))`
      : await sql`SELECT i.id,j.estimate_id AS root_estimate_id,i.buyer_id,'Invoice '||i.id AS title,i.total_cents-i.paid_cents AS balance_cents,i.status FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id JOIN buyers b ON b.id=i.buyer_id WHERE i.id=${id} AND b.active AND ((${customerToken}<>'' AND i.invoice_token=${customerToken}) OR (${portalToken}<>'' AND b.token=${portalToken}))`;
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    if (b.kind === 'estimate' && doc.status !== 'approved') return res.status(409).json({ error: 'Approve the estimate before requesting a deposit.' });
    if (amount > Number(doc.balance_cents)) return res.status(409).json({ error: 'Amount exceeds the remaining balance.' });
    const merchant = merchantFor(doc.buyer_id);
    if (!merchant || !process.env.SQUARE_SANDBOX_WEBHOOK_SIGNATURE_KEY || !process.env.SQUARE_SANDBOX_WEBHOOK_URL) return res.status(503).json({ error: 'V Performance Square sandbox connection is not ready. No charge was made.' });
    if (!await verifyMerchant(merchant)) return res.status(503).json({ error: 'The business Square sandbox merchant could not be verified.' });
    const estimateId = b.kind === 'estimate' ? id : null, invoiceId = b.kind === 'invoice' ? id : null;
    const dueQuery = b.kind === 'estimate'
      ? sql`SELECT e.deposit_cents-e.deposit_paid_cents AS balance_cents FROM vr_estimates e WHERE e.id=${id} AND e.buyer_id=${doc.buyer_id} AND e.status='approved' AND NOT EXISTS(SELECT 1 FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id WHERE j.estimate_id=e.id AND i.buyer_id=e.buyer_id)`
      : sql`SELECT i.total_cents-i.paid_cents AS balance_cents FROM vr_invoices i WHERE i.id=${id} AND i.buyer_id=${doc.buyer_id}`;
    // Balance and pending-checkout state are re-read after the shared estimate-chain lock.
    const [, , [pending]] = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`vr-payment:${doc.buyer_id}:${doc.root_estimate_id}`},0))`,
      dueQuery,
      sql`WITH due AS (
        SELECT e.deposit_cents-e.deposit_paid_cents AS balance_cents FROM vr_estimates e WHERE ${b.kind}='estimate' AND e.id=${estimateId} AND e.buyer_id=${doc.buyer_id} AND e.status='approved' AND NOT EXISTS(SELECT 1 FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id WHERE j.estimate_id=e.id AND i.buyer_id=e.buyer_id)
        UNION ALL SELECT i.total_cents-i.paid_cents FROM vr_invoices i WHERE ${b.kind}='invoice' AND i.id=${invoiceId} AND i.buyer_id=${doc.buyer_id}
      ), existing AS (
        SELECT p.* FROM vr_payment_requests p LEFT JOIN vr_invoices i ON i.id=p.invoice_id AND i.buyer_id=p.buyer_id LEFT JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id
        WHERE p.buyer_id=${doc.buyer_id} AND coalesce(p.estimate_id,j.estimate_id)=${doc.root_estimate_id} AND p.status='pending'
      ), created AS (
        INSERT INTO vr_payment_requests(buyer_id,estimate_id,invoice_id,amount_cents,request_key,merchant_id,location_id)
        SELECT ${doc.buyer_id},${estimateId},${invoiceId},${amount},${crypto.randomUUID()},${merchant.merchant_id},${merchant.location_id} FROM due WHERE balance_cents>=${amount} AND NOT EXISTS(SELECT 1 FROM existing) RETURNING *
      ) SELECT * FROM created UNION ALL SELECT * FROM existing WHERE estimate_id IS NOT DISTINCT FROM ${estimateId}::bigint AND invoice_id IS NOT DISTINCT FROM ${invoiceId}::bigint`,
    ]);
    if (!pending) return res.status(409).json({ error: 'Balance changed or another payment is pending. Reload the document.' });
    if (Number(pending.amount_cents) !== amount) return res.status(409).json({ error: 'A payment link already exists for a different amount. Complete that payment first.' });
    if (pending.merchant_id !== merchant.merchant_id || pending.location_id !== merchant.location_id) return res.status(409).json({ error: 'The pending payment belongs to a previous merchant connection. Contact support.' });
    if (pending.checkout_url) return res.status(200).json({ ok: true, url: pending.checkout_url, mode: 'sandbox' });
    const result = await squareRequest(merchant, '/v2/online-checkout/payment-links', {
      idempotency_key: pending.request_key,
      quick_pay: { name: `SANDBOX TEST — ${doc.title}`, price_money: { amount, currency: 'USD' }, location_id: merchant.location_id },
      checkout_options: { allow_tipping: false },
      payment_note: `Vehicle Radar sandbox ${b.kind} ${id}`,
    });
    const link = result.payment_link;
    if (!link?.url || !link.order_id) throw new Error('Invalid sandbox checkout response');
    const checkoutUrl = new URL(link.url);
    if(checkoutUrl.protocol!=='https:' || !['squareupsandbox.com','square.link','square.site'].some(domain=>checkoutUrl.hostname===domain||checkoutUrl.hostname.endsWith('.'+domain))) throw new Error('Invalid checkout host');
    await sql`UPDATE vr_payment_requests SET square_order_id=${link.order_id},checkout_url=${link.url} WHERE id=${pending.id} AND buyer_id=${doc.buyer_id}`;
    return res.status(200).json({ ok: true, url: link.url, mode: 'sandbox' });
  } catch (e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[square-checkout]', e.code || e.name); return res.status(502).json({ error: 'Unable to create the sandbox checkout. Please retry; no payment status was changed.' }); }
}
