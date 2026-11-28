import { randomBytes, createHash } from 'node:crypto';
import { db, body, clean, noStore, rateLimit, clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';

const ID = value => { if (typeof value!=='number' && !(typeof value==='string' && /^\d+$/.test(value))) return null; const n = Number(value); return Number.isSafeInteger(n) && n > 0 ? n : null; };
const defaults = ['customers','estimates','jobs','invoices','reports'];
const token = () => randomBytes(32).toString('base64url');
export function validateEstimate(b) {
  if (!ID(b.customer_id) || !clean(b.title, 160) || !Array.isArray(b.items) || !b.items.length || b.items.length > 50) return null;
  const items = b.items.map(item => ({description: clean(item?.description, 240), quantity: item?.quantity, unit_price_cents: item?.unit_price_cents}));
  if (items.some(i => !i.description || !Number.isSafeInteger(i.quantity) || i.quantity < 1 || i.quantity > 1000 || !Number.isSafeInteger(i.unit_price_cents) || i.unit_price_cents < 0 || i.unit_price_cents > 100000000)) return null;
  const total = items.reduce((sum,i) => sum + i.quantity * i.unit_price_cents, 0);
  const deposit = b.deposit_cents ?? 0;
  if (!Number.isSafeInteger(total) || total <= 0 || total > 100000000 || !Number.isSafeInteger(deposit) || deposit < 0 || deposit > total) return null;
  return {customer_id: ID(b.customer_id), title: clean(b.title,160), items, total, deposit};
}

export default async function handler(req,res) {
  noStore(res);
  if (!['GET','POST'].includes(req.method)) { res.setHeader('Allow','GET, POST'); return res.status(405).json({error:'Method not allowed'}); }
  const access = clean(req.headers['x-portal-token'],80);
  if (access.length < 20) return res.status(401).json({error:'Use your private business portal link.'});
  if (!rateLimit(`business:${clientIp(req)}`,240,60000)) return res.status(429).json({error:'Too many requests. Please try again shortly.'});
  try {
    const sql = db();
    const [buyer] = await sql`SELECT id,business_name,contact_name,services FROM buyers WHERE token=${access} AND active=true`;
    if (!buyer) return res.status(401).json({error:'This business link is not active.'});
    const [setting] = await sql`SELECT config FROM vr_business_settings WHERE buyer_id=${buyer.id}`;
    const settings = setting?.config || {};
    const modules = Array.isArray(settings.modules) ? settings.modules : defaults;
    const enabled = name => modules.includes(name);
    if (req.method === 'GET') {
      const [customers,estimates,jobs,invoices] = await Promise.all([
        enabled('customers') ? sql`SELECT * FROM vr_customers WHERE buyer_id=${buyer.id} ORDER BY created_at DESC` : [],
        enabled('estimates') ? sql`SELECT * FROM vr_estimates WHERE buyer_id=${buyer.id} ORDER BY created_at DESC` : [],
        enabled('jobs') ? sql`SELECT * FROM vr_jobs WHERE buyer_id=${buyer.id} ORDER BY scheduled_at DESC` : [],
        enabled('invoices') ? sql`SELECT * FROM vr_invoices WHERE buyer_id=${buyer.id} ORDER BY created_at DESC` : [],
      ]);
      return res.status(200).json({buyer,settings,customers,estimates,jobs,invoices});
    }
    let b; try { b=body(req); } catch { return res.status(400).json({error:'Invalid request body.'}); }
    if (!b || typeof b!=='object' || Array.isArray(b)) return res.status(400).json({error:'Invalid request body.'});
    const required = {convert_lead:'customers',convert_card:'customers',create_estimate:'estimates',schedule_job:'jobs',job_status:'jobs',create_invoice:'invoices'}[b.action];
    if (!required) return res.status(400).json({error:'Unknown action.'});
    if (!enabled(required)) return res.status(403).json({error:'This module is not enabled for your business.'});
    if (b.action==='convert_lead') {
      const id=ID(b.lead_id); if (!id) return res.status(400).json({error:'Invalid lead.'});
      // Selection and insertion are one statement: another tenant's ID cannot enter a customer record.
      const [customer]=await sql`INSERT INTO vr_customers(buyer_id,name,phone,email,vehicle,contact_key,source_lead_id)
        SELECT buyer_id,name,phone,COALESCE(email,''),COALESCE(vehicle,''),
          CASE WHEN length(regexp_replace(phone,'[^0-9]','','g'))>=10 THEN 'phone:'||right(regexp_replace(phone,'[^0-9]','','g'),10) ELSE 'lead:'||id::text END,id
        FROM leads WHERE id=${id} AND buyer_id=${buyer.id}
        ON CONFLICT(buyer_id,contact_key) DO UPDATE SET contact_key=EXCLUDED.contact_key RETURNING *`;
      if (!customer) return res.status(404).json({error:'Lead not found for this business.'});
      return res.status(200).json({ok:true,customer});
    }
    if (b.action==='convert_card') {
      const id=ID(b.assignment_id); if (!id) return res.status(400).json({error:'Invalid assigned prospect.'});
      const [card]=await sql`SELECT a.id,p.name,p.contact FROM assignments a JOIN prospects p ON p.id=a.prospect_id WHERE a.id=${id} AND a.buyer_id=${buyer.id}`;
      if (!card) return res.status(404).json({error:'Assigned prospect not found.'});
      const contact=Array.isArray(card.contact)?card.contact:[];
      const phone=clean(contact.find(c=>/phone|line/i.test(c.label||'') && String(c.value||'').replace(/\D/g,'').length>=10)?.value,40);
      const email=clean(contact.find(c=>/email/i.test(c.label||'') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value||''))?.value,160);
      const key=phone?'phone:'+phone.replace(/\D/g,'').slice(-10):email?'email:'+email.toLowerCase():'assignment:'+id;
      const [customer]=await sql`INSERT INTO vr_customers(buyer_id,name,phone,email,contact_key,source_assignment_id) VALUES(${buyer.id},${clean(card.name,160)},${phone},${email},${key},${id}) ON CONFLICT(buyer_id,contact_key) DO UPDATE SET contact_key=EXCLUDED.contact_key RETURNING *`;
      return res.status(200).json({ok:true,customer});
    }
    if (b.action==='create_estimate') {
      const v=validateEstimate(b); if (!v) return res.status(400).json({error:'Enter a customer, title, valid item quantities/prices and deposit no greater than the total.'});
      // Explicit request key supports retries. Stable content fallback protects clients that do not yet send one.
      const requestKey=clean(b.request_key,100)||createHash('sha256').update(JSON.stringify(v)).digest('hex');
      const [estimate]=await sql`INSERT INTO vr_estimates(buyer_id,customer_id,title,items,total_cents,deposit_cents,approval_token,request_key)
        SELECT ${buyer.id},id,${v.title},${JSON.stringify(v.items)}::jsonb,${v.total},${v.deposit},${token()},${requestKey}
        FROM vr_customers WHERE id=${v.customer_id} AND buyer_id=${buyer.id}
        ON CONFLICT(buyer_id,request_key) DO UPDATE SET request_key=EXCLUDED.request_key RETURNING *`;
      if (!estimate) return res.status(404).json({error:'Customer not found for this business.'});
      return res.status(200).json({ok:true,estimate});
    }
    if (b.action==='schedule_job') {
      const id=ID(b.estimate_id), date=new Date(b.scheduled_at);
      if (!id || typeof b.scheduled_at!=='string' || !Number.isFinite(date.getTime())) return res.status(400).json({error:'Choose an estimate and a valid scheduled date/time.'});
      const [job]=await sql`INSERT INTO vr_jobs(buyer_id,estimate_id,scheduled_at) SELECT buyer_id,id,${date.toISOString()}::timestamptz FROM vr_estimates WHERE id=${id} AND buyer_id=${buyer.id} AND status='approved' ON CONFLICT(buyer_id,estimate_id) DO UPDATE SET estimate_id=EXCLUDED.estimate_id RETURNING *`;
      if (!job) return res.status(409).json({error:'The estimate must be approved by the customer before scheduling.'});
      return res.status(200).json({ok:true,job});
    }
    if (b.action==='job_status') {
      const id=ID(b.id); if (!id || !['in_progress','completed'].includes(b.status)) return res.status(400).json({error:'Invalid job status.'});
      const prior=b.status==='in_progress'?'scheduled':'in_progress';
      const [job]=await sql`UPDATE vr_jobs SET status=${b.status},updated_at=now() WHERE id=${id} AND buyer_id=${buyer.id} AND (status=${prior} OR status=${b.status}) RETURNING *`;
      if (!job) return res.status(409).json({error:'Job not found or the requested status transition is not available.'});
      return res.status(200).json({ok:true,job});
    }
    if (b.action==='create_invoice') {
      const id=ID(b.job_id); if (!id) return res.status(400).json({error:'Invalid job.'});
      const [invoice]=await sql`INSERT INTO vr_invoices(buyer_id,job_id,total_cents,paid_cents,status,invoice_token)
        SELECT j.buyer_id,j.id,e.total_cents,e.deposit_paid_cents,CASE WHEN e.deposit_paid_cents>=e.total_cents THEN 'paid' WHEN e.deposit_paid_cents>0 THEN 'partial' ELSE 'unpaid' END,${token()} FROM vr_jobs j JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id
        WHERE j.id=${id} AND j.buyer_id=${buyer.id} AND j.status='completed'
        ON CONFLICT(buyer_id,job_id) DO UPDATE SET job_id=EXCLUDED.job_id RETURNING *`;
      if (!invoice) return res.status(409).json({error:'Complete the job before creating its invoice.'});
      return res.status(200).json({ok:true,invoice});
    }
  } catch(e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[business] request failed',e.code||e.name); return res.status(500).json({error:'Unable to save business data. Please try again.'}); }
}
