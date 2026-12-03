import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { FORMS, validateSubmission } from '../api/_intake.js';

const asModule = s => 'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const helperURL = new URL('../api/_intake.js',import.meta.url).href;
const util = (await fs.readFile(new URL('../api/_util.js',import.meta.url),'utf8')).replace(/import\s*\{\s*neon\s*\}\s*from\s*['"]@neondatabase\/serverless['"];?/, 'const neon = () => globalThis.__intakeSql;');
const source=(await fs.readFile(new URL('../api/intake.js',import.meta.url),'utf8')).replace("'./_util.js'",JSON.stringify(asModule(util))).replace("'./_intake.js'",JSON.stringify(helperURL));
const handler=(await import(asModule(source))).default;
const customer=FORMS.find(f=>f.group==='customer'),company=FORMS.find(f=>f.group==='company');
function payload(form=customer){return{form_id:form.id,version:form.version,submission_key:randomUUID(),answers:Object.fromEntries(form.sections.flatMap(s=>s.fields).filter(f=>f.required).map(f=>[f.id,'QA only']))};}
let pass=0,fail=0,seq=0;
async function test(name,fn){try{await fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.log('FAIL '+name+': '+e.message);}}
async function invoke(options={}){
 const calls=[];
 globalThis.__intakeSql=async(strings,...values)=>{const query=strings.join('?');calls.push({query,values});return options.sql?options.sql(query,values):[];};
 const req={method:options.method||'POST',headers:{'x-forwarded-for':`198.51.100.${++seq}`,...options.headers},body:options.body??payload()};
 const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(value){this.value=value;return this;}};
 await handler(req,res);return{...res,calls};
}
process.env.ADMIN_PIN='intake-test-only';process.env.FLOWHQ_INTAKE_ENABLED='true';
const owner={'x-admin-pin':process.env.ADMIN_PIN},tenant={'x-portal-token':'a'.repeat(32)};
const sql=(q)=>q.includes('FROM buyers')?[{id:7}]:q.includes('INSERT')?[{id:1,status:'submitted',created_at:new Date().toISOString()}]:[];
await test('all 38 forms have unique ids and fields',()=>{assert.equal(FORMS.length,38);assert.equal(new Set(FORMS.map(f=>f.id)).size,38);for(const f of FORMS){const fields=f.sections.flatMap(s=>s.fields);assert.equal(new Set(fields.map(x=>x.id)).size,fields.length,f.id);assert.ok(fields.length>=10);}});
await test('every customer and industry form validates a complete submission',()=>{for(const form of FORMS.filter(f=>f.group!=='company'))assert.equal(validateSubmission(payload(form)).form.id,form.id);});
await test('every company form requires owner access',()=>{for(const form of FORMS.filter(f=>f.group==='company')){assert.throws(()=>validateSubmission(payload(form)));assert.equal(validateSubmission(payload(form),true).form.id,form.id);}});
await test('stale revisions unknown fields and overlong values rejected',()=>{const b=payload();assert.throws(()=>validateSubmission({...b,version:'old'}));assert.throws(()=>validateSubmission({...b,answers:{...b.answers,unknown:'x'}}));const k=Object.keys(b.answers)[0];assert.throws(()=>validateSubmission({...b,answers:{...b.answers,[k]:'x'.repeat(1501)}}));});
await test('missing required answer and invalid UUID rejected',()=>{const b=payload();delete b.answers[Object.keys(b.answers)[0]];assert.throws(()=>validateSubmission(b));assert.throws(()=>validateSubmission({...payload(),submission_key:'-'.repeat(36)}));});
await test('disabled service rejects before accessing database',async()=>{process.env.FLOWHQ_INTAKE_ENABLED='false';try{const r=await invoke({headers:tenant});assert.equal(r.statusCode,503);assert.equal(r.calls.length,0);}finally{process.env.FLOWHQ_INTAKE_ENABLED='true';}});
await test('anonymous requests rejected before database',async()=>{const r=await invoke();assert.equal(r.statusCode,401);assert.equal(r.calls.length,0);assert.equal(r.headers['Cache-Control'],'no-store');});
await test('inactive or nonexistent tenant cannot submit',async()=>{const r=await invoke({headers:tenant});assert.equal(r.statusCode,401);assert.ok(!r.calls.some(c=>c.query.includes('INSERT')));});
await test('tenant identity comes from token and ignores supplied buyer id',async()=>{const r=await invoke({headers:tenant,body:{...payload(),buyer_id:999},sql});assert.equal(r.statusCode,200);const insert=r.calls.find(c=>c.query.includes('INSERT'));assert.ok(insert.values.includes(7));assert.ok(!insert.values.includes(999));assert.ok(insert.values.includes('buyer:7'));});
await test('tenant cannot submit company records',async()=>{const r=await invoke({headers:tenant,body:payload(company),sql});assert.equal(r.statusCode,400);assert.ok(!r.calls.some(c=>c.query.includes('INSERT')));});
await test('owner cannot impersonate a tenant submission',async()=>{const r=await invoke({headers:owner,sql});assert.equal(r.statusCode,400);assert.ok(!r.calls.length);});
await test('owner company records have no buyer scope',async()=>{const r=await invoke({headers:owner,body:payload(company),sql});assert.equal(r.statusCode,200);const insert=r.calls.find(c=>c.query.includes('INSERT'));assert.equal(insert.values[0],null);assert.ok(insert.values.includes('owner'));});
await test('tenant reads only its own submissions',async()=>{const r=await invoke({method:'GET',headers:tenant,sql});assert.equal(r.statusCode,200);const select=r.calls.find(c=>c.query.includes('vr_intake_submissions'));assert.match(select.query,/WHERE buyer_id=\?/);assert.deepEqual(select.values,[7]);});
await test('owner reads bounded records',async()=>{const r=await invoke({method:'GET',headers:owner,sql});assert.equal(r.statusCode,200);assert.match(r.calls[0].query,/LIMIT 100/);});
await test('malformed JSON controlled and conflicting retries return 409',async()=>{const r=await invoke({headers:owner,body:'{bad'});assert.equal(r.statusCode,400);const conflict=await invoke({headers:tenant,sql:q=>q.includes('FROM buyers')?[{id:7}]:[]});assert.equal(conflict.statusCode,409);});
await test('idempotent retry requires same form revision and answers',async()=>{const r=await invoke({headers:tenant,sql});const insert=r.calls.find(c=>c.query.includes('INSERT'));assert.match(insert.query,/ON CONFLICT\(scope,submission_key\)/);assert.match(insert.query,/answers=EXCLUDED.answers/);assert.match(insert.query,/form_version=EXCLUDED.form_version/);});
await test('missing table returns setup status without leaking SQL',async()=>{const r=await invoke({method:'GET',headers:owner,sql:()=>{throw Object.assign(Error('private SQL'),{code:'42P01'});}});assert.equal(r.statusCode,503);assert.ok(!JSON.stringify(r.value).includes('private SQL'));});
await test('wrong owner PIN is capped by the shared owner lockout',async()=>{const ip={'x-forwarded-for':'203.0.113.77','x-admin-pin':'wrong'};let last;for(let i=0;i<11;i++){globalThis.__intakeSql=async()=>[];const req={method:'GET',headers:ip,body:{}};const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(v){this.value=v;return this;}};await handler(req,res);last=res.statusCode;}assert.equal(last,429);});
await test('unsupported method rejected',async()=>{const r=await invoke({method:'DELETE',headers:owner});assert.equal(r.statusCode,405);assert.equal(r.calls.length,0);});
console.log(`RESULT ${pass}/${pass+fail} intake checks passed`);process.exitCode=fail?1:0;
