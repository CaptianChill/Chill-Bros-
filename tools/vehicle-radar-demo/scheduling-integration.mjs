// Scheduling + notifications against the real handlers and embedded PostgreSQL. Preview mode: nothing is sent.
// Run against a fresh demo server after integration.mjs.
import assert from 'node:assert/strict';
const origin=`http://127.0.0.1:${process.env.VR_FIXTURE_PORT||8765}`;
const owner={'x-portal-token':'synthetic-vehicle-radar-vp-owner'};
const other={'x-portal-token':'synthetic-vehicle-radar-other-owner'};
async function api(route,headers={},payload){const r=await fetch(origin+'/api/'+route,{headers:{...headers,'content-type':'application/json'},...(payload?{method:'POST',body:JSON.stringify(payload)}:{})});return {status:r.status,data:await r.json().catch(()=>({}))};}
const good=(r)=>{assert.equal(r.status,200,JSON.stringify(r));return r.data;};
const portal=async()=>good(await api('portal',owner));
const msgs=async(event)=>(await portal()).schedule.messages.filter(m=>m.event===event&&mine(m));

// 1. New website lead: customer receipt + shop alert recorded (held, not sent).
const tag='Sched QA '+Date.now();
const phone='210555'+String(Date.now()).slice(-4), e164='+1'+phone;
const mine=m=>m.recipient===e164||m.recipient==='sched.qa@example.com'||m.audience!=='customer';
good(await api('lead',{'x-forwarded-for':'198.51.100.'+(Date.now()%200)},{name:tag,phone,email:'sched.qa@example.com',consent:true,business:'vperformance',service:'Brake job',vehicle:'2019 Civic'}));
let P=await portal();
assert.equal(P.schedule.ready,true);assert.equal(P.schedule.notify_mode,'preview');
const lead=P.leads.find(l=>l.name===tag);assert.ok(lead,'lead routed to shop');
const received=P.schedule.messages.filter(m=>m.event==='lead_received'&&mine(m));
assert.ok(received.some(m=>m.audience==='customer'&&m.channel==='sms'&&m.recipient===e164),'customer text queued');
assert.ok(received.some(m=>m.audience==='customer'&&m.channel==='email'),'customer email queued');
assert.ok(received.every(m=>m.status==='held'),'preview mode never sends');
assert.ok(P.schedule.slots.length>20,'shop sees open slots');

// 2. Book a visit from the lead page, move it, cross-tenant blocked, cancel.
assert.equal((await api('portal',other,{action:'book_visit',lead_id:lead.id,starts_at:P.schedule.slots[3]})).status,404);
const v1=good(await api('portal',owner,{action:'book_visit',lead_id:lead.id,starts_at:P.schedule.slots[3],purpose:'Brake check'})).visit;
const v2=good(await api('portal',owner,{action:'book_visit',lead_id:lead.id,starts_at:P.schedule.slots[4]})).visit;
assert.equal(v1.id,v2.id,'moving keeps one visit');
P=await portal();
assert.equal(P.schedule.visits.filter(v=>v.lead_id===lead.id).length,1);
assert.equal(P.leads.find(l=>l.id===lead.id).buyer_status,'contacted');
assert.equal((await msgs('visit_booked')).filter(m=>m.audience==='customer'&&m.channel==='sms').length,2,'booked + moved each confirmed');
good(await api('portal',owner,{action:'cancel_visit',id:v1.id}));
assert.equal((await portal()).schedule.visits.filter(v=>v.lead_id===lead.id).length,0);
assert.equal((await msgs('visit_cancelled')).length>=1,true);

// 3. Quote where the customer picks the time.
const customer=good(await api('business',owner,{action:'convert_lead',lead_id:lead.id})).customer;
const est=good(await api('business',owner,{action:'create_estimate',customer_id:customer.id,title:'Front brakes',items:[{description:'Pads + rotors',quantity:1,unit_price_cents:42000}],scheduling:'customer',send:true,request_key:'sched-'+Date.now()})).estimate;
assert.equal(est.scheduling,'customer');
assert.ok((await msgs('quote_sent')).some(m=>m.body.includes('/customer?token=')),'quote link sent');
const ch={'x-customer-token':est.approval_token};
assert.equal(good(await api('customer',ch)).booking,null);
assert.equal((await api('customer',ch,{action:'book',starts_at:P.schedule.slots[10]})).status,409,'cannot book before approval');
good(await api('customer',ch,{action:'approve',name:tag,consent:true}));
good(await api('customer',ch,{action:'approve',name:tag,consent:true}));
const approvedMsgs=await msgs('quote_approved');
assert.equal(approvedMsgs.filter(m=>m.audience==='customer'&&m.channel==='sms').length,1,'approval message deduped');
assert.ok(approvedMsgs.some(m=>m.audience==='shop'),'shop told about approval');
const doc=good(await api('customer',ch));
assert.equal(doc.booking.mode,'customer');assert.ok(doc.booking.slots.length>10);
assert.equal(doc.record.buyer_id,undefined,'internal ids not exposed');
const night=new Date(doc.booking.slots[0]);night.setUTCHours(8,0,0,0); // 2-3 AM shop time
assert.equal((await api('customer',ch,{action:'book',starts_at:night.toISOString()})).status,409,'closed hours refused');
const pick=doc.booking.slots[2];
const booked=good(await api('customer',ch,{action:'book',starts_at:pick}));
assert.equal(new Date(booked.scheduled_at).toISOString(),pick);
assert.equal(good(await api('customer',ch,{action:'book',starts_at:doc.booking.slots[5]})).already,true,'second booking keeps the first time');
assert.equal(new Date(good(await api('customer',ch)).booking.scheduled_at).toISOString(),pick);
P=await portal();
assert.ok(!P.schedule.slots.includes(pick),'booked slot no longer offered');
assert.ok(P.schedule.jobs.some(j=>j.booked_by==='customer'),'job on the shop calendar');
assert.ok((await msgs('job_booked')).some(m=>m.audience==='shop'),'shop told the customer booked');
assert.equal(P.leads.find(l=>l.id===lead.id).buyer_status,'booked');

// 4. Quote where the shop sets the time, then moves it.
const est2=good(await api('business',owner,{action:'create_estimate',customer_id:customer.id,title:'Alignment',items:[{description:'4-wheel alignment',quantity:1,unit_price_cents:12000}],scheduling:'shop',request_key:'sched2-'+Date.now()})).estimate;
good(await api('business',owner,{action:'approve_estimate',id:est2.id,approved_name:tag}));
assert.equal((await api('customer',{'x-customer-token':est2.approval_token},{action:'book',starts_at:pick})).status,409,'customer cannot self-book a shop-scheduled job');
const B=good(await api('business',owner));assert.ok(B.slots.length>10);assert.equal(B.buyer.token,undefined);
const job=good(await api('business',owner,{action:'schedule_job',estimate_id:est2.id,scheduled_at:B.slots[6]})).job;
good(await api('business',owner,{action:'reschedule_job',id:job.id,scheduled_at:B.slots[7]}));
assert.ok((await msgs('job_rescheduled')).length>=1);
// 5. Invoice + paid at the counter.
good(await api('business',owner,{action:'job_status',id:job.id,status:'in_progress'}));
good(await api('business',owner,{action:'job_status',id:job.id,status:'completed'}));
const inv=good(await api('business',owner,{action:'create_invoice',job_id:job.id})).invoice;
assert.ok((await msgs('invoice_sent')).some(m=>m.body.includes('/customer?invoice=')));
good(await api('business',owner,{action:'record_payment',id:inv.id,amount_cents:12000,method:'card'}));
assert.ok((await msgs('invoice_paid')).some(m=>m.audience==='customer'));
assert.ok((await portal()).schedule.messages.every(m=>m.status==='held'));
console.log('PASS lead alert → visit booked/moved/cancelled → quote sent → approved (deduped) → customer picked a slot (closed hours + double booking refused) → shop-set job moved → invoice → paid. All messages held in preview; tenant isolation kept.');
