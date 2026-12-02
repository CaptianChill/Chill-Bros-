import crypto from 'node:crypto';
import { db, noStore } from './_util.js';
import { merchantFor, resolvePlatformMerchant, squareRequest, webhookConfig, webhookKeys } from './_square.js';
import { applyShopPayment, applyBillPayment, paymentMatches } from './_payments.js';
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
  const {url}=webhookConfig(), keys=webhookKeys();
  if(!keys.length||!url) return res.status(503).json({error:'Square webhook is not configured.'});
  try {
    let raw='';
    if(req.readable && !req.readableEnded) { for await(const chunk of req) { raw+=chunk.toString('utf8'); if(Buffer.byteLength(raw)>262144) return res.status(413).json({error:'Body too large'}); } }
    else if(typeof req.body==='string') raw=req.body;
    else if(Buffer.isBuffer(req.body)) raw=req.body.toString('utf8');
    else return res.status(400).json({error:'Raw webhook body required.'});
    if(Buffer.byteLength(raw)>262144) return res.status(413).json({error:'Body too large'});
    if(!keys.some(key=>validSignature(raw,req.headers['x-square-hmacsha256-signature'],key,url))) return res.status(403).json({error:'Invalid signature'});
    const event=JSON.parse(raw);
    if(!['payment.created','payment.updated'].includes(event.type)) return res.status(200).json({ok:true,ignored:true});
    const paymentId=event.data?.object?.payment?.id;
    if(typeof paymentId!=='string') return res.status(400).json({error:'Missing payment ID'});
    const sql=db();
    const orderId=event.data?.object?.payment?.order_id||'';
    const [request]=await sql`SELECT p.*,coalesce(p.estimate_id,j.estimate_id) AS root_estimate_id FROM vr_payment_requests p LEFT JOIN vr_invoices i ON i.id=p.invoice_id AND i.buyer_id=p.buyer_id LEFT JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id WHERE p.square_order_id=${orderId}`;
    if(request) {
      // A customer paying a shop.
      const merchant=merchantFor(request.buyer_id);
      if(!merchant||merchant.merchant_id!==event.merchant_id||merchant.merchant_id!==request.merchant_id) return res.status(409).json({error:'Merchant mismatch'});
      // Re-read Square's authenticated record; a webhook or redirect alone never marks paid.
      const {payment}=await squareRequest(merchant,'/v2/payments/'+encodeURIComponent(paymentId));
      if(!paymentMatches(payment,request)) return res.status(409).json({error:'Payment does not match request'});
      if(payment.status!=='COMPLETED') return res.status(200).json({ok:true,ignored:true});
      await applyShopPayment(sql,request,payment);
      return res.status(200).json({ok:true});
    }
    // A shop paying its BookedUp bill.
    const [bill]=await sql`SELECT * FROM vr_shop_bills WHERE square_order_id=${orderId}`.catch(e=>{if(e?.code==='42P01')return [];throw e;});
    if(!bill) return res.status(200).json({ok:true,ignored:true});
    const merchant=await resolvePlatformMerchant();
    if(!merchant||merchant.merchant_id!==event.merchant_id||merchant.merchant_id!==bill.merchant_id) return res.status(409).json({error:'Merchant mismatch'});
    const {payment}=await squareRequest(merchant,'/v2/payments/'+encodeURIComponent(paymentId));
    if(!paymentMatches(payment,bill)) return res.status(409).json({error:'Payment does not match bill'});
    if(payment.status!=='COMPLETED') return res.status(200).json({ok:true,ignored:true});
    await applyBillPayment(sql,bill,payment);
    return res.status(200).json({ok:true});
  }catch(e){console.error('[square-webhook]',e.code||e.name);return res.status(500).json({error:'Unable to verify payment; retry notification.'});}
}
