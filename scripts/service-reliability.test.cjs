/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const {PGlite}=require('@electric-sql/pglite');
function load(file,deps={}){const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};new Function('require','module','exports',source)(n=>n==='server-only'?{}:deps[n]||require(n),mod,mod.exports);return mod.exports;}
test('coupon economics: dates, thresholds, units, customer eligibility and no stacking',()=>{
 const {campaignDiscount}=load('lib/chillbros/service-campaign.ts'),now=new Date('2026-12-12T12:00:00Z'),base={returningCustomer:true,routine:true,laborCents:50000,annualPlanCents:120000,units:2,alreadyUsed:false};
 assert.equal(campaignDiscount('SAVE25',base,now),2500);assert.equal(campaignDiscount('SAVE50',base,now),5000);assert.equal(campaignDiscount('CARE12',base,now),14400);
 for(const patch of [{returningCustomer:false},{routine:false},{alreadyUsed:true},{laborCents:24999}])assert.equal(campaignDiscount('SAVE25',{...base,...patch},now),0);
 assert.equal(campaignDiscount('CARE12',{...base,units:1},now),0);assert.equal(campaignDiscount('SAVE50',base,new Date('2027-01-01T06:00:00Z')),0);
});
test('public speech only accepts signed, short-lived generated answers',()=>{
 const original=process.env.RECEPTIONIST_SIGNING_SECRET;process.env.RECEPTIONIST_SIGNING_SECRET='unit-test-key-not-production';
 try{const receptionist=load('lib/chillbros/public-receptionist.ts',{'@/lib/supabase/service-client':{},'./claude':{},'./autopilot/store':{},'./autopilot/playbook':{},'./receptionist-guide':{}}),token=receptionist.speechToken('Safe service guidance',1000);assert.equal(receptionist.speechText(token,1001),'Safe service guidance');assert.equal(receptionist.speechText(token+'x',1001),null);assert.equal(receptionist.speechText(token,700000),null);assert.equal(receptionist.publicOrigin(new Request('https://chill-bros.vercel.app/api/receptionist',{headers:{origin:'https://evil.example'}})),false)}finally{if(original===undefined)delete process.env.RECEPTIONIST_SIGNING_SECRET;else process.env.RECEPTIONIST_SIGNING_SECRET=original;}
});
test('atomic PostgreSQL booking: retries, last slot, exact contact matching, rollback and private counters',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table chillbros_customers(id uuid primary key default gen_random_uuid(),name text,phone text,email text,address text);
 create table chillbros_profiles(id uuid primary key default gen_random_uuid(),role text,status text);
 create table chillbros_autopilot_settings(id int primary key,jobs_per_slot int);
 create table chillbros_jobs(id uuid primary key default gen_random_uuid(),job_number text default 'QA-ONLY',customer_id uuid not null references chillbros_customers(id),status text,location text,scope text,scheduled_window text,assigned_tech_id uuid,created_at timestamptz default now(),archived_at timestamptz);
 create table chillbros_customer_service_history(customer_id uuid,note text);create table chillbros_workflow_events(job_id uuid,stage text,message text);
 insert into chillbros_profiles(role,status) values('technician','active');insert into chillbros_autopilot_settings values(1,1);`);
 await db.exec(fs.readFileSync('supabase/migrations/20261212135128_chillpros_public_service_reliability.sql','utf8'));
 const payload={name:'Fictional QA',phone:'2105550100',email:'qa@example.invalid',address:'Fictional test location',window:'2026-12-21 08:00-10:00 CT',scope:'Synthetic fixture',urgency:'routine',campaign_code:'SAVE25'};
 const first=await db.query('select chillbros_book_service_atomic($1,$2) as result',['11111111-1111-4111-8111-111111111111',JSON.stringify(payload)]);assert.equal(first.rows[0].result.created_customer,true);
 const retry=await db.query('select chillbros_book_service_atomic($1,$2) as result',['11111111-1111-4111-8111-111111111111',JSON.stringify(payload)]);assert.equal(retry.rows[0].result.replayed,true);assert.equal(retry.rows[0].result.job_id,first.rows[0].result.job_id);
 await assert.rejects(db.query('select chillbros_book_service_atomic($1,$2)',['22222222-2222-4222-8222-222222222222',JSON.stringify({...payload,phone:'2105550101',email:'other@example.invalid'})]),/just taken/);
 assert.equal((await db.query('select count(*)::int n from chillbros_customers')).rows[0].n,1);
 const next=await db.query('select chillbros_book_service_atomic($1,$2) as result',['33333333-3333-4333-8333-333333333333',JSON.stringify({...payload,window:'2026-12-21 10:00-12:00 CT'})]);assert.equal(next.rows[0].result.created_customer,false);assert.equal(next.rows[0].result.customer_id,first.rows[0].result.customer_id);
 await db.query('update chillbros_customers set email=null,address=$1 where id=$2',['Original private record',first.rows[0].result.customer_id]);
 await db.query('select chillbros_book_service_atomic($1,$2)',['44444444-4444-4444-8444-444444444444',JSON.stringify({...payload,email:'unverified@example.invalid',address:'Different entered address',window:'2026-12-21 12:00-14:00 CT'})]);
 const preserved=(await db.query('select email,address from chillbros_customers where id=$1',[first.rows[0].result.customer_id])).rows[0];assert.equal(preserved.email,null);assert.equal(preserved.address,'Original private record');
 await assert.rejects(db.query('select chillbros_book_service_atomic($1,$2)',['11111111-1111-4111-8111-111111111111',JSON.stringify({...payload,phone:'2105550102'})]),/Request has changed/);
 assert.equal((await db.query("select has_function_privilege('anon','chillbros_book_service_atomic(uuid,jsonb)','EXECUTE') permitted")).rows[0].permitted,false);
 assert.equal((await db.query("select has_table_privilege('anon','chillbros_online_booking_requests','SELECT') permitted")).rows[0].permitted,false);
 for(let i=0;i<8;i++)assert.equal((await db.query('select chillbros_public_service_limit($1,$2) ok',['a'.repeat(64),'reception'])).rows[0].ok,true);
 assert.equal((await db.query('select chillbros_public_service_limit($1,$2) ok',['a'.repeat(64),'reception'])).rows[0].ok,false);
 }finally{await db.close();}
});
test('danger never reaches Claude and invented prices/booking claims use the safe guide',async()=>{
 const original=process.env.RECEPTIONIST_SIGNING_SECRET;process.env.RECEPTIONIST_SIGNING_SECRET='test-only';
 try{
  const guide=load('lib/chillbros/receptionist-guide.ts'),playbook=load('lib/chillbros/autopilot/playbook.ts');let calls=0;
  const model={askClaude:async()=>{calls++;return {ok:true,text:'You are booked. Repair costs $888.'}}};
  const receptionist=load('lib/chillbros/public-receptionist.ts',{'@/lib/supabase/service-client':{createServiceRoleClient:()=>({})},'./claude':model,'./autopilot/store':{getAutopilotSettings:async()=>({residential_service_fee:'$155',commercial_service_fee:'$155'}),loadOpenSlots:async()=>[]},'./autopilot/playbook':playbook,'./receptionist-guide':guide});
  const danger=await receptionist.receptionistAnswer('My fryer smells like gas');assert.equal(danger.topic,'danger');assert.equal(calls,0);assert.match(danger.reply,/safe location|safe/);
  const result=await receptionist.receptionistAnswer('My cooler is warm');assert.equal(result.mode,'guide');assert.equal(calls,1);assert.doesNotMatch(result.reply,/888|booked/);
 }finally{if(original===undefined)delete process.env.RECEPTIONIST_SIGNING_SECRET;else process.env.RECEPTIONIST_SIGNING_SECRET=original;}
});
