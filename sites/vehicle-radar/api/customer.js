import { db,body,clean,noStore,rateLimit,clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';
import { bookingConfig, openSlots, loadBusy, isOpenSlot } from './_slots.js';
import { notify, buyerRow, siteUrl } from './_notify.js';
import { shopPaymentsReady, squareEnv } from './_square.js';
export default async function handler(req,res) {
  noStore(res);
  res.setHeader('Referrer-Policy','no-referrer');
  if (!['GET','POST'].includes(req.method)) { res.setHeader('Allow','GET, POST'); return res.status(405).json({error:'Method not allowed'}); }
  if (!rateLimit(`customer:${clientIp(req)}`,90,60000)) return res.status(429).json({error:'Too many requests. Please try again shortly.'});
  const access=clean(req.headers['x-customer-token'],100);
  if (!/^[A-Za-z0-9_-]{32,100}$/.test(access)) return res.status(401).json({error:'Use your private customer link.'});
  try {
    const sql=db();
    const vpId=Number(process.env.VPERFORMANCE_BUYER_ID)||0;
    const kind=req.query?.kind==='invoice'?'invoice':'estimate';
    const [record]=kind==='invoice'
      ? await sql`SELECT i.id,i.buyer_id,i.total_cents,i.paid_cents,i.status,i.created_at,e.title,e.items,e.deposit_cents,c.name AS customer_name,c.vehicle,b.business_name,(SELECT s.config->>'logo_url' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS logo_url,(SELECT s.config->>'brand_color' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS brand_color,b.phone AS shop_phone,(SELECT s.config->>'address' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS shop_address,(SELECT s.config->'booking'->>'tz' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS shop_tz,(b.id=${vpId}) AS is_vp FROM vr_invoices i JOIN vr_jobs j ON j.id=i.job_id AND j.buyer_id=i.buyer_id JOIN vr_estimates e ON e.id=j.estimate_id AND e.buyer_id=j.buyer_id JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id JOIN buyers b ON b.id=i.buyer_id WHERE i.invoice_token=${access} AND b.active=true`
      : await sql`SELECT e.id,e.title,e.items,e.total_cents,e.deposit_cents,e.deposit_paid_cents,e.status,e.created_at,e.approved_at,e.approved_name,e.scheduling,e.buyer_id,e.customer_id,c.name AS customer_name,c.vehicle,b.business_name,(SELECT s.config->>'logo_url' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS logo_url,(SELECT s.config->>'brand_color' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS brand_color,b.phone AS shop_phone,(SELECT s.config->>'address' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS shop_address,(SELECT s.config->'booking'->>'tz' FROM vr_business_settings s WHERE s.buyer_id=b.id) AS shop_tz,(b.id=${vpId}) AS is_vp FROM vr_estimates e JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id JOIN buyers b ON b.id=e.buyer_id WHERE e.approval_token=${access} AND b.active=true`;
    if (!record) return res.status(404).json({error:'This customer link is not available.'});
    // Scheduling state for an approved estimate: booked time, or open slots when the customer picks.
    let booking=null;
    if (kind==='estimate' && record.status==='approved') {
      const [job]=await sql`SELECT scheduled_at,status FROM vr_jobs WHERE estimate_id=${record.id} AND buyer_id=${record.buyer_id}`;
      booking={ mode:record.scheduling||'shop', scheduled_at:job?.scheduled_at||null, slots:[] };
      if (!job && booking.mode==='customer') { const config=await shopConfig(sql,record.buyer_id); booking.tz=config.tz; booking.slots=openSlots({busy:await loadBusy(sql,record.buyer_id,config),config}); }
    }
    const { buyer_id:_b, customer_id:_c, ...publicRecord } = record;
    const pay={ready:shopPaymentsReady(record.buyer_id),mode:squareEnv()};
    if (req.method==='GET') return res.status(200).json({kind,record:publicRecord,booking,pay});
    if (kind!=='estimate') return res.status(405).json({error:'Invoice status is updated only by verified payment processing.'});
    let b; try { b=body(req); } catch { return res.status(400).json({error:'Invalid request body.'}); }
    if (b?.action==='book') return book(sql,record,access,b,res);
    if (b?.action!=='approve' || b.consent!==true || !clean(b.name,160)) return res.status(400).json({error:'Enter your name and confirm authorization to approve this estimate.'});
    const [saved]=await sql`UPDATE vr_estimates SET status='approved',approved_at=now(),approved_name=${clean(b.name,160)} WHERE approval_token=${access} AND status='draft' AND buyer_id IN(SELECT id FROM buyers WHERE active=true) RETURNING id,status,approved_at,approved_name`;
    // Repeated approval is idempotent and cannot overwrite the original authorization identity/time.
    if (!saved && record.status!=='approved') return res.status(409).json({error:'This estimate changed. Reload before approving.'});
    if (saved) {
      const [shop,[customer]]=await Promise.all([buyerRow(sql,record.buyer_id),sql`SELECT name,phone,email FROM vr_customers WHERE id=${record.customer_id} AND buyer_id=${record.buyer_id}`]);
      await notify(sql,'quote_approved',{customer,shop,title:record.title,totalCents:record.total_cents,scheduling:record.scheduling||'shop',
        link:`${siteUrl()}/customer?token=${encodeURIComponent(access)}`,workspaceUrl:shop?.token?`${siteUrl()}/business?t=${encodeURIComponent(shop.token)}#today`:''},`approved:${record.id}`);
    }
    return res.status(200).json({ok:true,estimate:saved||record});
  } catch(e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[customer] request failed',e.code||e.name); return res.status(500).json({error:'Unable to load this customer document.'}); }
}

async function shopConfig(sql, buyerId) {
  const [setting]=await sql`SELECT config FROM vr_business_settings WHERE buyer_id=${buyerId}`;
  return bookingConfig(setting?.config?.booking);
}

// Customer picks their own drop-off time from the shop's open slots (only when the shop chose "customer picks").
async function book(sql, record, access, b, res) {
  if (record.status!=='approved') return res.status(409).json({error:'Approve the estimate first.'});
  if ((record.scheduling||'shop')!=='customer') return res.status(409).json({error:'The shop will confirm your time with you.'});
  const start=new Date(typeof b.starts_at==='string'?b.starts_at:'');
  if (!Number.isFinite(start.getTime())) return res.status(400).json({error:'Pick one of the open times.'});
  const config=await shopConfig(sql,record.buyer_id);
  // The time must be one we actually offer (hours, notice, horizon, room left).
  if (!isOpenSlot(start.toISOString(),{busy:await loadBusy(sql,record.buyer_id,config),config})) return res.status(409).json({error:'That time is not available. Pick one of the open times.'});
  // Re-check capacity and insert under a per-shop lock so two customers can't take the last spot in the same window.
  const [, inserted]=await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`vr-calendar:${record.buyer_id}`},0))`,
    sql`INSERT INTO vr_jobs(buyer_id,estimate_id,scheduled_at,booked_by)
       SELECT e.buyer_id,e.id,${start.toISOString()}::timestamptz,'customer' FROM vr_estimates e
       WHERE e.approval_token=${access} AND e.status='approved' AND e.scheduling='customer'
         AND (SELECT count(*) FROM (SELECT scheduled_at AS s, ${config.slot_minutes}::int AS m FROM vr_jobs WHERE buyer_id=e.buyer_id AND status<>'completed'
              UNION ALL SELECT starts_at, duration_minutes FROM vr_appointments WHERE buyer_id=e.buyer_id AND status='confirmed') busy
              WHERE busy.s < ${start.toISOString()}::timestamptz + make_interval(mins => ${config.slot_minutes}) AND busy.s + make_interval(mins => busy.m) > ${start.toISOString()}::timestamptz) < ${config.capacity}
       ON CONFLICT(buyer_id,estimate_id) DO NOTHING RETURNING *`,
  ], { isolationLevel: 'ReadCommitted' });
  const job=inserted?.[0];
  if (!job) {
    const [existing]=await sql`SELECT scheduled_at FROM vr_jobs WHERE estimate_id=${record.id} AND buyer_id=${record.buyer_id}`;
    if (existing) return res.status(200).json({ok:true,scheduled_at:existing.scheduled_at,already:true});
    return res.status(409).json({error:'That time was just taken. Pick another one.'});
  }
  await sql`UPDATE leads SET buyer_status='booked' WHERE buyer_id=${record.buyer_id} AND buyer_status IN ('new','contacted','quoted') AND id=(SELECT source_lead_id FROM vr_customers WHERE id=${record.customer_id} AND buyer_id=${record.buyer_id})`;
  const [shop,[customer]]=await Promise.all([buyerRow(sql,record.buyer_id),sql`SELECT name,phone,email FROM vr_customers WHERE id=${record.customer_id} AND buyer_id=${record.buyer_id}`]);
  await notify(sql,'job_booked',{customer,shop,title:record.title,startsAt:job.scheduled_at,bookedBy:'customer',
    workspaceUrl:shop?.token?`${siteUrl()}/business?t=${encodeURIComponent(shop.token)}#jobs`:''},`job:${job.id}`);
  return res.status(200).json({ok:true,scheduled_at:job.scheduled_at});
}
