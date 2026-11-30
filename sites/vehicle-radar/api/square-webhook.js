import crypto from 'node:crypto';
import { db, noStore } from './_util.js';
import { merchantFor, squareRequest } from './_square.js';
import { notify, buyerRow, siteUrl } from './_notify.js';
export const config = { api: { bodyParser: false } };

export function validSignature(raw, signature, key, url) {
  if (!key || !url || typeof signature !== 'string') return false;
  const expected = crypto.createHmac('sha256',key).update(url + raw).digest('base64');
  const a=Buffer.from(expected), b=Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a,b);
}
export default async function handler(req,res) {
  noStore(res);
  if(req.method !== 'POST') return res.status(405).json({error:'Method not allowed'});
  const key=process.env.SQUARE_SANDBOX_WEBHOOK_SIGNATURE_KEY,url=process.env.SQUARE_SANDBOX_WEBHOOK_URL;
  if(!key||!url) return res.status(503).json({error:'Square sandbox webhook is not configured.'});
  try {
    let raw='';
    if(req.readable && !req.readableEnded) { for await(const chunk of req) { raw+=chunk.toString('utf8'); if(Buffer.byteLength(raw)>262144) return res.status(413).json({error:'Body too large'}); } }
    else if(typeof req.body==='string') raw=req.body;
    else if(Buffer.isBuffer(req.body)) raw=req.body.toString('utf8');
    else return res.status(400).json({error:'Raw webhook body required.'});
    if(Buffer.byteLength(raw)>262144) return res.status(413).json({error:'Body too large'});
    if(!validSignature(raw,req.headers['x-square-hmacsha256-signature'],key,url)) return res.status(403).json({error:'Invalid signature'});
    const event=JSON.parse(raw);
    if(!['payment.created','payment.updated'].includes(event.type)) return res.status(200).json({ok:true,ignored:true});
    const paymentId=event.data?.object?.payment?.id;
    if(typeof paymentId!=='string') return res.status(400).json({error:'Missing payment ID'});
    const sql=db();
    const orderId=event.data?.object?.payment?.order_id;
    const [request]=await sql`SELECT p.*,coalesce(p.estimate_id,j.estimate_id) AS root_estimate_id FROM vr_payment_requests p LEFT JOIN vr_invoices i ON i.id=p.invoice_id AND i.buyer_id=p.buyer_id LEFT JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id WHERE p.square_order_id=${orderId||''}`;
    if(!request) return res.status(200).json({ok:true,ignored:true});
    const merchant=merchantFor(request.buyer_id);
    if(!merchant||merchant.merchant_id!==event.merchant_id||merchant.merchant_id!==request.merchant_id) return res.status(409).json({error:'Merchant mismatch'});
    // Re-read Square's authenticated record; a webhook or redirect alone never marks paid.
    const {payment}=await squareRequest(merchant,'/v2/payments/'+encodeURIComponent(paymentId));
    if(payment?.order_id!==request.square_order_id||payment.location_id!==request.location_id||payment.amount_money?.currency!=='USD'||Number(payment.amount_money.amount)!==Number(request.amount_cents)) return res.status(409).json({error:'Payment does not match request'});
    if(payment.status!=='COMPLETED') return res.status(200).json({ok:true,ignored:true});
    const receipt=typeof payment.receipt_url==='string'&&/^https:\/\//.test(payment.receipt_url)?payment.receipt_url:null;
    await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`vr-payment:${request.buyer_id}:${request.root_estimate_id}`},0))`,
      sql`UPDATE vr_payment_requests SET status='completed',square_payment_id=${payment.id},receipt_url=${receipt},completed_at=now() WHERE id=${request.id} AND status='pending'`,
      // Totals = online payments + counter payments (vr_manual_payments). Never online alone, or a counter payment is lost.
      sql`UPDATE vr_estimates e SET deposit_paid_cents=LEAST(e.deposit_cents,
          (SELECT coalesce(sum(p.amount_cents),0) FROM vr_payment_requests p WHERE p.estimate_id=e.id AND p.buyer_id=e.buyer_id AND p.status='completed')
          +(SELECT coalesce(sum(m.amount_cents),0) FROM vr_manual_payments m WHERE m.estimate_id=e.id AND m.buyer_id=e.buyer_id))
        WHERE e.id=${request.estimate_id} AND e.buyer_id=${request.buyer_id}`,
      sql`UPDATE vr_invoices i SET paid_cents=totals.paid,status=CASE WHEN totals.paid>=i.total_cents THEN 'paid' WHEN totals.paid>0 THEN 'partial' ELSE 'unpaid' END FROM (SELECT i2.id,LEAST(i2.total_cents,coalesce(e.deposit_paid_cents,0)
          +(SELECT coalesce(sum(p.amount_cents),0) FROM vr_payment_requests p WHERE p.invoice_id=i2.id AND p.buyer_id=i2.buyer_id AND p.status='completed')
          +(SELECT coalesce(sum(m.amount_cents),0) FROM vr_manual_payments m WHERE m.invoice_id=i2.id AND m.buyer_id=i2.buyer_id)) AS paid
        FROM vr_invoices i2 JOIN vr_jobs j ON j.id=i2.job_id AND j.buyer_id=i2.buyer_id JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id WHERE i2.buyer_id=${request.buyer_id} AND j.estimate_id=${request.root_estimate_id}) totals WHERE i.id=totals.id AND i.buyer_id=${request.buyer_id}`,
    ]);
    // Paid in full online: tell the customer and the shop (after the money is safely recorded).
    const [paid]=await sql`SELECT i.id,i.total_cents,i.invoice_token,e.title,c.name,c.phone,c.email FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id
      JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id
      WHERE i.buyer_id=${request.buyer_id} AND j.estimate_id=${request.root_estimate_id} AND i.status='paid'`.catch(()=>[]);
    if(paid) await notify(sql,'invoice_paid',{customer:{name:paid.name,phone:paid.phone,email:paid.email},shop:await buyerRow(sql,request.buyer_id),title:paid.title,totalCents:paid.total_cents,link:`${siteUrl()}/customer?invoice=${encodeURIComponent(paid.invoice_token)}`},`paid:${paid.id}`);
    return res.status(200).json({ok:true});
  }catch(e){console.error('[square-webhook]',e.code||e.name);return res.status(500).json({error:'Unable to verify payment; retry notification.'});}
}
