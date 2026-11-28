import { db,body,clean,noStore,rateLimit,clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';
export default async function handler(req,res) {
  noStore(res);
  res.setHeader('Referrer-Policy','no-referrer');
  if (!['GET','POST'].includes(req.method)) { res.setHeader('Allow','GET, POST'); return res.status(405).json({error:'Method not allowed'}); }
  if (!rateLimit(`customer:${clientIp(req)}`,90,60000)) return res.status(429).json({error:'Too many requests. Please try again shortly.'});
  const access=clean(req.headers['x-customer-token'],100);
  if (!/^[A-Za-z0-9_-]{32,100}$/.test(access)) return res.status(401).json({error:'Use your private customer link.'});
  try {
    const sql=db();
    const kind=req.query?.kind==='invoice'?'invoice':'estimate';
    const [record]=kind==='invoice'
      ? await sql`SELECT i.id,i.total_cents,i.paid_cents,i.status,i.created_at,e.title,e.items,e.deposit_cents,c.name AS customer_name,c.vehicle,b.business_name FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id JOIN buyers b ON b.id=i.buyer_id WHERE i.invoice_token=${access} AND b.active=true`
      : await sql`SELECT e.id,e.title,e.items,e.total_cents,e.deposit_cents,e.deposit_paid_cents,e.status,e.created_at,e.approved_at,e.approved_name,c.name AS customer_name,c.vehicle,b.business_name FROM vr_estimates e JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id JOIN buyers b ON b.id=e.buyer_id WHERE e.approval_token=${access} AND b.active=true`;
    if (!record) return res.status(404).json({error:'This customer link is not available.'});
    if (req.method==='GET') return res.status(200).json({kind,record});
    if (kind!=='estimate') return res.status(405).json({error:'Invoice status is updated only by verified payment processing.'});
    let b; try { b=body(req); } catch { return res.status(400).json({error:'Invalid request body.'}); }
    if (b?.action!=='approve' || b.consent!==true || !clean(b.name,160)) return res.status(400).json({error:'Enter your name and confirm authorization to approve this estimate.'});
    const [saved]=await sql`UPDATE vr_estimates SET status='approved',approved_at=now(),approved_name=${clean(b.name,160)} WHERE approval_token=${access} AND status='draft' AND buyer_id IN(SELECT id FROM buyers WHERE active=true) RETURNING id,status,approved_at,approved_name`;
    // Repeated approval is idempotent and cannot overwrite the original authorization identity/time.
    if (!saved && record.status!=='approved') return res.status(409).json({error:'This estimate changed. Reload before approving.'});
    return res.status(200).json({ok:true,estimate:saved||record});
  } catch(e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[customer] request failed',e.code||e.name); return res.status(500).json({error:'Unable to load this customer document.'}); }
}
