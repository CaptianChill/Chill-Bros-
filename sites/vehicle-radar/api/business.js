import { randomBytes, createHash } from 'node:crypto';
import { db, body, clean, noStore, rateLimit, clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';
import { bookingConfig, openSlots, loadBusy } from './_slots.js';
import { notify, notifyMode, siteUrl } from './_notify.js';
import { shopPaymentsReady, squareEnv } from './_square.js';
import { scheduleFollowups } from './_followups.js';
import { normalizePriceList } from './_pricelist.js';

const ID = value => { if (typeof value!=='number' && !(typeof value==='string' && /^\d+$/.test(value))) return null; const n = Number(value); return Number.isSafeInteger(n) && n > 0 ? n : null; };
const defaults = ['customers','estimates','jobs','invoices','reports'];
const token = () => randomBytes(32).toString('base64url');
const METHODS = ['cash','card','check','zelle','other'];
export function validateEstimate(b) {
  if (!ID(b.customer_id) || !clean(b.title, 160) || !Array.isArray(b.items) || !b.items.length || b.items.length > 50) return null;
  const items = b.items.map(item => ({description: clean(item?.description, 240), quantity: item?.quantity, unit_price_cents: item?.unit_price_cents}));
  if (items.some(i => !i.description || !Number.isSafeInteger(i.quantity) || i.quantity < 1 || i.quantity > 1000 || !Number.isSafeInteger(i.unit_price_cents) || i.unit_price_cents < 0 || i.unit_price_cents > 100000000)) return null;
  const total = items.reduce((sum,i) => sum + i.quantity * i.unit_price_cents, 0);
  const deposit = b.deposit_cents ?? 0;
  if (!Number.isSafeInteger(total) || total <= 0 || total > 100000000 || !Number.isSafeInteger(deposit) || deposit < 0 || deposit > total) return null;
  return {customer_id: ID(b.customer_id), title: clean(b.title,160), items, total, deposit};
}

// Keeps the lead portal in step with the business workspace: a lead that became a customer
// moves forward (contacted -> quoted -> booked) and never moves backward or out of "lost".
const STAGE = {contacted:1, quoted:2, booked:3};
async function advanceSource(sql, buyerId, customerId, stage) {
  const rank = STAGE[stage];
  const earlier = Object.keys(STAGE).filter(s => STAGE[s] < rank).concat('new');
  await sql`UPDATE leads SET buyer_status=${stage} WHERE buyer_id=${buyerId} AND buyer_status = ANY(${earlier})
    AND id=(SELECT source_lead_id FROM vr_customers WHERE id=${customerId} AND buyer_id=${buyerId})`;
  await sql`UPDATE assignments SET buyer_status=${stage} WHERE buyer_id=${buyerId} AND buyer_status = ANY(${earlier})
    AND id=(SELECT source_assignment_id FROM vr_customers WHERE id=${customerId} AND buyer_id=${buyerId})`;
}
const docUrl = (kind, value) => `${siteUrl()}/customer?${kind}=${encodeURIComponent(value)}`;
const customerOf = async (sql, buyerId, customerId) => (await sql`SELECT name,phone,email FROM vr_customers WHERE id=${customerId} AND buyer_id=${buyerId}`)[0] || null;
async function jobContext(sql, buyerId, jobId) {
  const [r] = await sql`SELECT j.id,j.scheduled_at,j.booked_by,e.id AS estimate_id,e.title,e.total_cents,c.name,c.phone,c.email FROM vr_jobs j
    JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id
    WHERE j.id=${jobId} AND j.buyer_id=${buyerId}`;
  return r ? { ...r, customer: { name: r.name, phone: r.phone, email: r.email } } : null;
}
const sync = (...args) => advanceSource(...args).catch(e => console.error('[business] pipeline sync skipped', e.code || e.name));

async function sendEstimate(sql, buyer, estimate) {
  const customer=await customerOf(sql,buyer.id,estimate.customer_id);
  await sql`UPDATE vr_estimates SET sent_at=now() WHERE id=${estimate.id} AND buyer_id=${buyer.id}`;
  // One send per estimate per minute: double taps and retries don't double-text the customer.
  return notify(sql,'quote_sent',{customer,shop:buyer,skipShop:true,title:estimate.title,totalCents:estimate.total_cents,depositCents:estimate.deposit_cents,scheduling:estimate.scheduling,link:docUrl('token',estimate.approval_token)},`${estimate.id}:${Math.floor(Date.now()/60000)}`);
}

// Creates the invoice for a completed job (once) and sends it to the customer. Returns null if the job isn't completed.
async function createInvoice(sql, buyer, jobId, send) {
  const [invoice]=await sql`INSERT INTO vr_invoices(buyer_id,job_id,total_cents,paid_cents,status,invoice_token)
    SELECT j.buyer_id,j.id,e.total_cents,e.deposit_paid_cents,CASE WHEN e.deposit_paid_cents>=e.total_cents THEN 'paid' WHEN e.deposit_paid_cents>0 THEN 'partial' ELSE 'unpaid' END,${token()} FROM vr_jobs j JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id
    WHERE j.id=${jobId} AND j.buyer_id=${buyer.id} AND j.status='completed'
    ON CONFLICT(buyer_id,job_id) DO UPDATE SET job_id=EXCLUDED.job_id RETURNING *, (xmax=0) AS created`;
  if (!invoice) return null;
  if (invoice.created && send) { const ctx=await jobContext(sql,buyer.id,jobId); if (ctx) await notify(sql,invoice.status==='paid'?'invoice_paid':'invoice_sent',{customer:ctx.customer,shop:buyer,title:ctx.title,totalCents:invoice.total_cents,paidCents:invoice.paid_cents,balanceCents:invoice.total_cents-invoice.paid_cents,link:docUrl('invoice',invoice.invoice_token)},`invoice:${invoice.id}`); }
  if (invoice.created && invoice.status==='paid') { const ctx=await jobContext(sql,buyer.id,jobId); if (ctx) await scheduleFollowups(sql,buyer.id,ctx.estimate_id); }
  return invoice;
}

export default async function handler(req,res) {
  noStore(res);
  if (!['GET','POST'].includes(req.method)) { res.setHeader('Allow','GET, POST'); return res.status(405).json({error:'Method not allowed'}); }
  const access = clean(req.headers['x-portal-token'],80);
  if (access.length < 20) return res.status(401).json({error:'Use your private business portal link.'});
  if (!rateLimit(`business:${clientIp(req)}`,240,60000)) return res.status(429).json({error:'Too many requests. Please try again shortly.'});
  try {
    const sql = db();
    const [buyer] = await sql`SELECT id,business_name,contact_name,phone,email,token,services FROM buyers WHERE token=${access} AND active=true`;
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
      let slots = [];
      try { const config = bookingConfig(settings.booking); slots = openSlots({ busy: await loadBusy(sql, buyer.id, config), config, notice: false }).slice(0, 200); }
      catch (e) { if (!setupPending(e)) throw e; }
      const { token: _t, phone: _p, email: _e, ...publicBuyer } = buyer;
      return res.status(200).json({buyer:publicBuyer,settings,customers,estimates,jobs,invoices,slots,notify_mode:notifyMode(),card_payments:{ready:shopPaymentsReady(buyer.id),mode:squareEnv()}});
    }
    let b; try { b=body(req); } catch { return res.status(400).json({error:'Invalid request body.'}); }
    if (!b || typeof b!=='object' || Array.isArray(b)) return res.status(400).json({error:'Invalid request body.'});
    const required = {convert_lead:'customers',convert_card:'customers',add_customer:'customers',create_estimate:'estimates',send_estimate:'estimates',set_scheduling:'estimates',approve_estimate:'estimates',record_deposit:'estimates',schedule_job:'jobs',reschedule_job:'jobs',job_status:'jobs',create_invoice:'invoices',record_payment:'invoices',save_price_list:'estimates'}[b.action];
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
      await sync(sql,buyer.id,customer.id,'contacted');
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
      await sync(sql,buyer.id,customer.id,'contacted');
      return res.status(200).json({ok:true,customer});
    }
    if (b.action==='add_customer') {
      // Walk-ins and phone calls: the shop adds the customer directly.
      const name=clean(b.name,160), phone=clean(b.phone,40), email=clean(b.email,160), vehicle=clean(b.vehicle,160);
      const digits=phone.replace(/\D/g,'');
      if (!name) return res.status(400).json({error:'Enter the customer name.'});
      if (phone && digits.length<10) return res.status(400).json({error:'Enter a full phone number with area code.'});
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({error:'Enter a valid email address.'});
      if (!phone && !email) return res.status(400).json({error:'Enter a phone number or email so you can reach the customer.'});
      const key=phone?'phone:'+digits.slice(-10):'email:'+email.toLowerCase();
      const [customer]=await sql`INSERT INTO vr_customers(buyer_id,name,phone,email,vehicle,contact_key) VALUES(${buyer.id},${name},${phone},${email},${vehicle},${key})
        ON CONFLICT(buyer_id,contact_key) DO UPDATE SET contact_key=EXCLUDED.contact_key RETURNING *, (xmax<>0) AS existing`;
      return res.status(200).json({ok:true,customer});
    }
    if (b.action==='create_estimate') {
      const v=validateEstimate(b); if (!v) return res.status(400).json({error:'Enter a customer, title, valid item quantities/prices and deposit no greater than the total.'});
      // Explicit request key supports retries. Stable content fallback protects clients that do not yet send one.
      const requestKey=clean(b.request_key,100)||createHash('sha256').update(JSON.stringify(v)).digest('hex');
      const scheduling=b.scheduling==='customer'?'customer':'shop';
      const [estimate]=await sql`INSERT INTO vr_estimates(buyer_id,customer_id,title,items,total_cents,deposit_cents,approval_token,request_key,scheduling)
        SELECT ${buyer.id},id,${v.title},${JSON.stringify(v.items)}::jsonb,${v.total},${v.deposit},${token()},${requestKey},${scheduling}
        FROM vr_customers WHERE id=${v.customer_id} AND buyer_id=${buyer.id}
        ON CONFLICT(buyer_id,request_key) DO UPDATE SET request_key=EXCLUDED.request_key RETURNING *`;
      if (!estimate) return res.status(404).json({error:'Customer not found for this business.'});
      await sync(sql,buyer.id,estimate.customer_id,'quoted');
      if (b.send===true) await sendEstimate(sql,buyer,estimate);
      return res.status(200).json({ok:true,estimate});
    }
    if (b.action==='send_estimate') {
      const id=ID(b.id); if (!id) return res.status(400).json({error:'Choose an estimate.'});
      const [estimate]=await sql`SELECT * FROM vr_estimates WHERE id=${id} AND buyer_id=${buyer.id}`;
      if (!estimate) return res.status(404).json({error:'Estimate not found.'});
      const sent=await sendEstimate(sql,buyer,estimate);
      return res.status(200).json({ok:true,sent:sent.length,notify_mode:notifyMode()});
    }
    if (b.action==='set_scheduling') {
      const id=ID(b.id); if (!id || !['shop','customer'].includes(b.scheduling)) return res.status(400).json({error:'Choose who picks the time.'});
      const [estimate]=await sql`UPDATE vr_estimates SET scheduling=${b.scheduling} WHERE id=${id} AND buyer_id=${buyer.id}
        AND NOT EXISTS(SELECT 1 FROM vr_jobs j WHERE j.estimate_id=vr_estimates.id AND j.buyer_id=vr_estimates.buyer_id) RETURNING *`;
      if (!estimate) return res.status(409).json({error:'This job is already on the calendar.'});
      if (estimate.status==='approved' && estimate.scheduling==='customer') {
        const customer=await customerOf(sql,buyer.id,estimate.customer_id);
        await notify(sql,'quote_approved',{customer,shop:buyer,skipShop:true,title:estimate.title,totalCents:estimate.total_cents,scheduling:'customer',link:docUrl('token',estimate.approval_token)},`pick:${estimate.id}`);
      }
      return res.status(200).json({ok:true,estimate});
    }
    if (b.action==='approve_estimate') {
      // Customer said yes in person or by phone. Records who approved it; the online link stays valid but is no longer needed.
      const id=ID(b.id), name=clean(b.approved_name,120);
      if (!id || !name) return res.status(400).json({error:'Enter the name of the person who approved the estimate.'});
      const [estimate]=await sql`UPDATE vr_estimates SET status='approved',approved_at=now(),approved_name=${'Recorded by shop: '+name}
        WHERE id=${id} AND buyer_id=${buyer.id} AND status='draft' RETURNING *`;
      if (!estimate) return res.status(409).json({error:'This estimate is already approved or was not found.'});
      const customer=await customerOf(sql,buyer.id,estimate.customer_id);
      await notify(sql,'quote_approved',{customer,shop:buyer,skipShop:true,title:estimate.title,totalCents:estimate.total_cents,scheduling:estimate.scheduling,link:docUrl('token',estimate.approval_token)},`approved:${estimate.id}`);
      return res.status(200).json({ok:true,estimate});
    }
    if (b.action==='record_deposit') {
      const id=ID(b.id), amount=b.amount_cents, method=METHODS.includes(b.method)?b.method:'other', note=clean(b.note,200);
      if (!id || !Number.isSafeInteger(amount) || amount<1) return res.status(400).json({error:'Enter the deposit amount received.'});
      // Same lock as online checkout/webhook for this estimate chain; the ledger row and the total move together.
      const [, [estimate]]=await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`vr-payment:${buyer.id}:${id}`},0))`,
        sql`WITH upd AS (UPDATE vr_estimates SET deposit_paid_cents=deposit_paid_cents+${amount}
          WHERE id=${id} AND buyer_id=${buyer.id} AND status='approved' AND deposit_paid_cents+${amount}<=deposit_cents
            AND NOT EXISTS(SELECT 1 FROM vr_jobs j JOIN vr_invoices i ON i.job_id=j.id AND i.buyer_id=j.buyer_id WHERE j.estimate_id=vr_estimates.id AND j.buyer_id=vr_estimates.buyer_id)
          RETURNING *), ledger AS (INSERT INTO vr_manual_payments(buyer_id,estimate_id,amount_cents,method,note) SELECT buyer_id,id,${amount},${method},${note} FROM upd)
          SELECT * FROM upd`,
      ]);
      if (!estimate) return res.status(409).json({error:'Deposit not recorded. The estimate must be approved, have no invoice yet, and the amount cannot exceed the deposit still owed.'});
      return res.status(200).json({ok:true,estimate});
    }
    if (b.action==='schedule_job') {
      const id=ID(b.estimate_id), date=new Date(b.scheduled_at);
      if (!id || typeof b.scheduled_at!=='string' || !Number.isFinite(date.getTime())) return res.status(400).json({error:'Choose an estimate and a valid scheduled date/time.'});
      const [job]=await sql`INSERT INTO vr_jobs(buyer_id,estimate_id,scheduled_at) SELECT buyer_id,id,${date.toISOString()}::timestamptz FROM vr_estimates WHERE id=${id} AND buyer_id=${buyer.id} AND status='approved' ON CONFLICT(buyer_id,estimate_id) DO UPDATE SET estimate_id=EXCLUDED.estimate_id RETURNING *, (xmax=0) AS created`;
      if (!job) return res.status(409).json({error:'The estimate must be approved by the customer before scheduling.'});
      const [est]=await sql`SELECT customer_id FROM vr_estimates WHERE id=${id} AND buyer_id=${buyer.id}`;
      if (est) await sync(sql,buyer.id,est.customer_id,'booked');
      if (job.created && b.notify!==false) { const ctx=await jobContext(sql,buyer.id,job.id); if (ctx) await notify(sql,'job_booked',{customer:ctx.customer,shop:buyer,skipShop:true,title:ctx.title,startsAt:ctx.scheduled_at,bookedBy:'shop'},`job:${job.id}`); }
      return res.status(200).json({ok:true,job});
    }
    if (b.action==='reschedule_job') {
      const id=ID(b.id), date=new Date(b.scheduled_at);
      if (!id || typeof b.scheduled_at!=='string' || !Number.isFinite(date.getTime())) return res.status(400).json({error:'Choose a valid new date/time.'});
      const [job]=await sql`UPDATE vr_jobs SET scheduled_at=${date.toISOString()}::timestamptz,updated_at=now() WHERE id=${id} AND buyer_id=${buyer.id} AND status='scheduled' RETURNING *`;
      if (!job) return res.status(409).json({error:'Only jobs that have not started can be moved.'});
      if (b.notify!==false) { const ctx=await jobContext(sql,buyer.id,job.id); if (ctx) await notify(sql,'job_rescheduled',{customer:ctx.customer,shop:buyer,skipShop:true,title:ctx.title,startsAt:ctx.scheduled_at},`job:${job.id}:${date.toISOString()}`); }
      return res.status(200).json({ok:true,job});
    }
    if (b.action==='job_status') {
      const id=ID(b.id); if (!id || !['in_progress','completed'].includes(b.status)) return res.status(400).json({error:'Invalid job status.'});
      const prior=b.status==='in_progress'?'scheduled':'in_progress';
      const [job]=await sql`UPDATE vr_jobs SET status=${b.status},updated_at=now() WHERE id=${id} AND buyer_id=${buyer.id} AND (status=${prior} OR status=${b.status}) RETURNING *`;
      if (!job) return res.status(409).json({error:'Job not found or the requested status transition is not available.'});
      // "Complete & send invoice": one tap finishes the job and bills the customer.
      if (b.status==='completed' && b.invoice===true && enabled('invoices')) { const invoice=await createInvoice(sql,buyer,id,b.notify!==false); return res.status(200).json({ok:true,job,invoice}); }
      return res.status(200).json({ok:true,job});
    }
    if (b.action==='create_invoice') {
      const id=ID(b.job_id); if (!id) return res.status(400).json({error:'Invalid job.'});
      const invoice=await createInvoice(sql,buyer,id,b.notify!==false);
      if (!invoice) return res.status(409).json({error:'Complete the job before creating its invoice.'});
      return res.status(200).json({ok:true,invoice});
    }
    if (b.action==='save_price_list') {
      const list=normalizePriceList(b.items);
      if (!list) return res.status(400).json({error:'Each service needs a name and a price like 150 or 150.00. Up to 60 services.'});
      await sql`INSERT INTO vr_business_settings(buyer_id,config) VALUES(${buyer.id},jsonb_build_object('price_list',${JSON.stringify(list)}::jsonb))
        ON CONFLICT(buyer_id) DO UPDATE SET config=vr_business_settings.config||jsonb_build_object('price_list',${JSON.stringify(list)}::jsonb),updated_at=now()`;
      return res.status(200).json({ok:true,price_list:list});
    }
    if (b.action==='record_payment') {
      // Payment taken at the counter (cash, card terminal, check, Zelle). Online Square payments still arrive through the webhook.
      const id=ID(b.id), amount=b.amount_cents, method=METHODS.includes(b.method)?b.method:'other', note=clean(b.note,200);
      if (!id || !Number.isSafeInteger(amount) || amount<1) return res.status(400).json({error:'Enter the amount received.'});
      const [root]=await sql`SELECT j.estimate_id FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id WHERE i.id=${id} AND i.buyer_id=${buyer.id}`;
      if (!root) return res.status(404).json({error:'Invoice not found.'});
      const [, [invoice]]=await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`vr-payment:${buyer.id}:${root.estimate_id}`},0))`,
        sql`WITH upd AS (UPDATE vr_invoices SET paid_cents=paid_cents+${amount},
            status=CASE WHEN paid_cents+${amount}>=total_cents THEN 'paid' ELSE 'partial' END
          WHERE id=${id} AND buyer_id=${buyer.id} AND paid_cents+${amount}<=total_cents RETURNING *),
          ledger AS (INSERT INTO vr_manual_payments(buyer_id,invoice_id,amount_cents,method,note) SELECT buyer_id,id,${amount},${method},${note} FROM upd)
          SELECT * FROM upd`,
      ]);
      if (!invoice) return res.status(409).json({error:'Payment not recorded. The amount is more than the balance due, or the invoice was not found.'});
      if (invoice.status==='paid') { const ctx=await jobContext(sql,buyer.id,invoice.job_id); if (ctx) { await notify(sql,'invoice_paid',{customer:ctx.customer,shop:buyer,title:ctx.title,totalCents:invoice.total_cents,link:docUrl('invoice',invoice.invoice_token)},`paid:${invoice.id}`); await scheduleFollowups(sql,buyer.id,ctx.estimate_id); } }
      return res.status(200).json({ok:true,invoice});
    }
  } catch(e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[business] request failed',e.code||e.name); return res.status(500).json({error:'Unable to save business data. Please try again.'}); }
}
