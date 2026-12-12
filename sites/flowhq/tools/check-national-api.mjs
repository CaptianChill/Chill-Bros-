import assert from 'node:assert/strict';
import {scryptSync,createHmac} from 'node:crypto';
import {q} from '../lib/db.js';
const base='http://127.0.0.1:4312',salt='national-qa-only',password='QA-Only-Not-Production-2026',email='national-owner@qa.invalid';
assert.ok(process.env.NATIONAL_QA==='isolated-branch','Run only with isolated QA configuration.');
for(const [name,role] of [['owner','owner'],['rep','rep']])await q("INSERT INTO users(email,name,salt,password_hash,role,active) VALUES($1,$2,$3,$4,$5,1) ON CONFLICT(email) DO UPDATE SET active=1",'national-'+name+'@qa.invalid','National QA '+name,salt,scryptSync(password,salt,64).toString('hex'),role);
async function login(name){const r=await fetch(base+'/api/auth/login',{method:'POST',headers:{origin:'http://localhost:4312','content-type':'application/json'},body:JSON.stringify({email:'national-'+name+'@qa.invalid',password})});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0]}
const cookie=await login('owner'),rep=await login('rep');
let r=await fetch(base+'/api/leads?kind=prospect',{headers:{cookie}}),data=await r.json();assert.equal(r.status,200,JSON.stringify(data));
for(const [id,setup,monthly] of [['gfound',399,0],['package',999,0],['refresh',1499,0],['fivepage',1799,0],['fresh',0,249],['care',0,89],['audit',49,0]]){const p=data.plans.find(p=>p.id===id&&p.group!=='retired');assert.ok(p,id);assert.deepEqual([p.setup,p.monthly],[setup,monthly])}
assert.equal((await fetch(base+'/api/leads?kind=prospect',{headers:{cookie:rep}})).status,403);
r=await fetch(base+'/api/jobs',{headers:{cookie}});data=await r.json();assert.equal(r.status,200,JSON.stringify(data));assert.equal(data.founding_left,0);assert.equal(data.offers.gfound.price,399);
const id='national-qa-'+crypto.randomUUID(),event={type:'payment.updated',data:{object:{payment:{id,status:'COMPLETED',amount_money:{amount:2450,currency:'USD'},note:'FlowBuilt Business Audit deposit — QA synthetic, not a charge',buyer_email_address:'qa@example.com'}}}},body=JSON.stringify(event);
const url=base+'/api/square/webhook',signature=createHmac('sha256',process.env.SQUARE_WEBHOOK_SIGNATURE_KEY).update(url+body).digest('base64');
const send=(sig=signature)=>fetch(url,{method:'POST',headers:{'content-type':'application/json','x-square-hmacsha256-signature':sig},body});
assert.equal((await send('invalid')).status,403);
const baseline=(await q("SELECT count(*)::int n FROM events WHERE kind='payment' AND subject='Paid: Business Audit $24.50'"))[0].n;
const responses=await Promise.all([send(),send()]);for(const r of responses)assert.equal(r.status,200,await r.text());
assert.equal((await q('SELECT count(*)::int AS n FROM payments WHERE id=$1',id))[0].n,1);
const events=await q("SELECT count(*)::int n FROM events WHERE kind='payment' AND subject='Paid: Business Audit $24.50'");assert.equal(events[0].n-baseline,1,'Concurrent replay must produce one owner event');
await q('UPDATE users SET active=0 WHERE email IN ($1,$2)',email,'national-rep@qa.invalid');
console.log('PASS: authenticated retail catalog, owner-only access, delivery prices, disabled automatic discounts, webhook signature, concurrent replay deduplication. Synthetic QA records only; no Square network calls or charges.');
