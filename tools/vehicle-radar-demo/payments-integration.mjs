// Counter payments must survive online payments (regression for the webhook recompute wiping them).
// Run against a fresh server started with VR_FAKE_SQUARE=1, after integration.mjs. Fake Square only; no real money.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const origin=`http://127.0.0.1:${process.env.VR_FIXTURE_PORT||8765}`;
const owner={'x-portal-token':'synthetic-vehicle-radar-vp-owner'};
async function api(route,headers={},payload){const r=await fetch(origin+'/api/'+route,{headers:{...headers,'content-type':'application/json'},...(payload?{method:'POST',body:JSON.stringify(payload)}:{})});return {status:r.status,data:await r.json().catch(()=>({}))};}
const good=(r)=>{assert.equal(r.status,200,JSON.stringify(r));return r.data;};
async function payOnline(kind,id,amount,headers){
  const link=good(await api('square-checkout',headers,{kind,id,amount_cents:amount}));
  const order=link.url.split('/').pop();
  const raw=JSON.stringify({type:'payment.updated',merchant_id:'MER1',data:{object:{payment:{id:order.replace('ORD','PAY'),order_id:order}}}});
  const sig=crypto.createHmac('sha256','fake-signature-key').update('https://fixture.test/api/square-webhook'+raw).digest('base64');
  const r=await fetch(origin+'/api/square-webhook',{method:'POST',headers:{'x-square-hmacsha256-signature':sig,'content-type':'application/json'},body:raw});
  assert.equal(r.status,200,await r.text());
}
const lead=good(await api('portal',owner)).leads[0];
const customer=good(await api('business',owner,{action:'convert_lead',lead_id:lead.id})).customer;
const estimate=good(await api('business',owner,{action:'create_estimate',customer_id:customer.id,title:'Ledger QA',items:[{description:'QA',quantity:1,unit_price_cents:100000}],deposit_cents:30000,request_key:'ledger-qa-'+Date.now()})).estimate;
good(await api('business',owner,{action:'approve_estimate',id:estimate.id,approved_name:'QA'}));
// $100 deposit at the counter, then $200 online: deposit must be $300, not $200.
good(await api('business',owner,{action:'record_deposit',id:estimate.id,amount_cents:10000,method:'cash'}));
await payOnline('estimate',estimate.id,20000,owner);
let D=good(await api('business',owner));
assert.equal(Number(D.estimates.find(e=>e.id===estimate.id).deposit_paid_cents),30000,'counter deposit survives online deposit');
const job=good(await api('business',owner,{action:'schedule_job',estimate_id:estimate.id,scheduled_at:'2026-12-08T15:00:00Z'})).job;
good(await api('business',owner,{action:'job_status',id:job.id,status:'in_progress'}));
good(await api('business',owner,{action:'job_status',id:job.id,status:'completed'}));
const invoice=good(await api('business',owner,{action:'create_invoice',job_id:job.id})).invoice;
assert.equal(Number(invoice.paid_cents),30000);
// $250 at the counter, then $450 online: paid in full, nothing lost.
good(await api('business',owner,{action:'record_payment',id:invoice.id,amount_cents:25000,method:'zelle'}));
await payOnline('invoice',invoice.id,45000,owner);
D=good(await api('business',owner));
const inv=D.invoices.find(i=>i.id===invoice.id);
assert.equal(Number(inv.paid_cents),100000,'counter payment survives online invoice payment');
assert.equal(inv.status,'paid');
assert.equal((await api('business',owner,{action:'record_payment',id:invoice.id,amount_cents:1})).status,409,'no overpayment');
console.log('PASS counter deposit + online deposit, counter payment + online payment: totals keep both, invoice paid in full, overpayment refused. Fake Square only.');
