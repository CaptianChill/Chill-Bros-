import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Isolated HTTP-handler contracts. No network, database, customer writes or payment activity.
const site = process.argv[2]?path.resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url));
const asModule = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
const util = (await fs.readFile(path.join(site, 'api/_util.js'), 'utf8'))
  .replace(/import\s*\{\s*neon\s*\}\s*from\s*['"]@neondatabase\/serverless['"];?/, 'const neon = () => globalThis.__qaSql;');
const utilUrl = asModule(util);
// Shared helpers with no relative imports of their own are inlined the same way.
const helperUrls = { './_util.js': utilUrl };
for (const helper of ['_slots', '_notify', '_schema-sql', '_schema', '_plans', '_square', '_shops', '_followups', '_payments', '_status', '_billing', '_scanner', '_shopinfo', '_pricelist']) {
  try {
    let source = await fs.readFile(path.join(site, `api/${helper}.js`), 'utf8');
    for (const [spec, url] of Object.entries(helperUrls)) source = source.replaceAll(`'${spec}'`, JSON.stringify(url));
    helperUrls[`./${helper}.js`] = asModule(source);
  } catch {}
}
async function handler(name) {
  let source = await fs.readFile(path.join(site, `api/${name}.js`), 'utf8');
  for (const [spec, url] of Object.entries(helperUrls)) source = source.replaceAll(`'${spec}'`, JSON.stringify(url));
  return (await import(asModule(source))).default;
}
const handlers = Object.fromEntries(await Promise.all(['lead', 'owner', 'portal', 'business'].map(async name => [name, await handler(name)])));
let seq = 0;
async function invoke(name, options = {}) {
  const calls = [];
  globalThis.__qaSql = Object.assign(async (strings, ...values) => {
    const query = strings.join('?'); calls.push({ query, values });
    return options.sql ? options.sql(query, values, calls.length) : [];
  }, { transaction: async queries => typeof queries === 'function' ? queries(globalThis.__qaSql) : Promise.all(queries) });
  const req = { method: options.method || 'POST', body: options.body || {}, headers: { 'x-forwarded-for': `192.0.2.${++seq}`, ...options.headers } };
  const res = { statusCode: 200, headers: {}, setHeader(k,v) { this.headers[k]=v; }, status(n) { this.statusCode=n; return this; }, json(value) { this.value=value; return this; } };
  await handlers[name](req, res);
  return { ...res, calls };
}
let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log(`PASS ${name}`); } catch (e) { failures++; console.log(`FAIL ${name}: ${e.message}`); }
}
process.env.ADMIN_PIN = 'qa-only-pin';
await test('admin missing PIN rejected before database', async () => { const r=await invoke('owner',{method:'GET'}); assert.equal(r.statusCode,401);assert.equal(r.calls.length,0); });
await test('portal missing token rejected before database', async () => { const r=await invoke('portal',{method:'GET'});assert.equal(r.statusCode,401);assert.equal(r.calls.length,0); });
await test('inactive tenant rejected', async () => { const r=await invoke('portal',{method:'GET',headers:{'x-portal-token':'qa-token-only-1234567890'},sql:()=>[{id:7,active:false}]});assert.equal(r.statusCode,401); });
await test('portal GET queries scoped to authenticated buyer', async () => { const r=await invoke('portal',{method:'GET',headers:{'x-portal-token':'qa-token-only-1234567890'},sql:(q)=>q.includes('FROM buyers')?[{id:7,active:true,business_name:'QA'}]:[]});assert.equal(r.statusCode,200);const scoped=r.calls.filter(c=>/FROM leads|FROM assignments/.test(c.query));assert.equal(scoped.length,2);for(const c of scoped){assert.match(c.query,/buyer_id = \?/);assert.ok(c.values.includes(7));} });
await test('cross-tenant or nonexistent portal update returns 404', async () => { const r=await invoke('portal',{headers:{'x-portal-token':'qa-token-only-1234567890'},body:{kind:'lead',id:55,status:'contacted'},sql:q=>q.includes('FROM buyers')?[{id:7,active:true}]:[]});assert.equal(r.statusCode,404);const update=r.calls.find(c=>/UPDATE leads/.test(c.query));assert.match(update.query,/buyer_id = \?/);assert.ok(update.values.includes(7)); });
await test('public GET cannot create a lead (it only reads a shop page)', async () => { const r=await invoke('lead',{method:'GET'});assert.equal(r.statusCode,404);assert.equal(r.calls.length,0); const p=await invoke('lead',{method:'PUT'});assert.equal(p.statusCode,405); });
await test('public missing consent rejected before database', async () => { const r=await invoke('lead',{body:{name:'QA',phone:'2105550100'}});assert.equal(r.statusCode,400);assert.equal(r.calls.length,0); });
await test('malformed public JSON returns controlled 400', async () => { const r=await invoke('lead',{body:'{invalid'});assert.equal(r.statusCode,400);assert.equal(r.calls.length,0); });
await test('admin invalid IDs rejected without update', async () => { const r=await invoke('owner',{headers:{'x-admin-pin':'qa-only-pin'},body:{action:'lead_status',id:'not-a-number',status:'new'}});assert.equal(r.statusCode,400);assert.equal(r.calls.filter(c=>/UPDATE/.test(c.query)).length,0); });
const validLead={name:'QA contract only',phone:'12105550100',consent:true,business:'vperformance',vehicle:'QA car',service:'PPF'};
await test('branded request selects unique active shop and assigns tenant',async()=>{const r=await invoke('lead',{body:validLead,sql:q=>q.includes('FROM buyers')?[{id:7}]:[]});assert.equal(r.statusCode,200);const insert=r.calls.find(c=>/INSERT INTO leads/.test(c.query));assert.ok(insert);assert.match(insert.query,/buyer_id, assigned_at, status/);assert.ok(insert.values.includes(7));assert.ok(insert.values.includes('assigned'));});
await test('ambiguous or missing branded shop saves inquiry unassigned',async()=>{for(const rows of [[],[{id:7},{id:8}]]){const r=await invoke('lead',{body:validLead,sql:q=>q.includes('FROM buyers')?rows:[]});assert.equal(r.statusCode,200);const ins=r.calls.filter(c=>/INSERT/.test(c.query));assert.equal(ins.length,1);assert.ok(!ins[0].values.includes(7)&&!ins[0].values.includes(8));}});
await test('unknown public business slug rejected',async()=>{const r=await invoke('lead',{body:{...validLead,business:'other-tenant'}});assert.equal(r.statusCode,400);assert.ok(r.calls.every(c=>!/INSERT/i.test(c.query)),'no lead saved');});
await test('shop website slug routes the lead to that shop only',async()=>{const r=await invoke('lead',{body:{...validLead,business:'eastside-auto'},sql:q=>q.includes('FROM buyers b LEFT JOIN vr_business_settings')?[{id:9,business_name:'Eastside Auto',active:true,config:{slug:'eastside-auto'}},{id:7,business_name:'V Performance',active:true,config:{}}]:[]});assert.equal(r.statusCode,200);const insert=r.calls.find(c=>/INSERT INTO leads/.test(c.query));assert.ok(insert,'lead saved');assert.ok(insert.values.includes(9),'routed to Eastside');assert.ok(!insert.values.includes(7),'not V Performance');});
await test('duplicate guard uses transaction lock and tenant-scoped time window',async()=>{const r=await invoke('lead',{body:validLead,sql:q=>q.includes('FROM buyers')?[{id:7}]:[]});assert.equal(r.statusCode,200);assert.ok(r.calls.some(c=>/pg_advisory_xact_lock/.test(c.query)));const insert=r.calls.find(c=>/INSERT/.test(c.query));assert.match(insert.query,/WHERE NOT EXISTS/);assert.match(insert.query,/buyer_id IS NOT DISTINCT FROM/);assert.match(insert.query,/interval '10 minutes'/);});
await test('20 authenticated admin reads avoid login-attempt limit',async()=>{for(let i=0;i<20;i++){const r=await invoke('owner',{method:'GET',headers:{'x-admin-pin':'qa-only-pin','x-forwarded-for':'192.0.2.200'}});assert.equal(r.statusCode,200);}});
await test('malformed authenticated JSON is controlled 400',async()=>{for(const [name,headers] of [['owner',{'x-admin-pin':'qa-only-pin'}],['portal',{'x-portal-token':'qa-token-only-1234567890'}]]){const r=await invoke(name,{headers,body:'{invalid',sql:q=>q.includes('FROM buyers')?[{id:7,active:true}]:[]});assert.equal(r.statusCode,400);}});
const schema = await import(helperUrls['./_schema.js']);
const { MIGRATIONS } = await import(helperUrls['./_schema-sql.js']);
await test('every migration names the table that marks it applied',async()=>{for(const [file] of MIGRATIONS)assert.ok(schema.MIGRATION_TABLES[file],`${file} missing from MIGRATION_TABLES`);});
await test('schema setup runs only the migrations that are missing',async()=>{const ran=[];const sql=Object.assign(async(strings,...values)=>{if(typeof strings==='string'){ran.push(strings);return [];}const q=strings.join('?');if(q.includes('unnest'))return values[0].map(n=>({name:n,ready:!n.endsWith('vr_lead_reviews')}));return [];},{transaction:async qs=>Promise.all(qs)});assert.equal(await schema.ensureSchema(sql),true);assert.ok(ran.length>0);assert.ok(ran.every(s=>!/vr_manual_payments|vr_notifications|vr_invoices/.test(s)),'older migrations must not re-run');assert.ok(ran.some(s=>/vr_lead_reviews/.test(s)));const none=Object.assign(async(strings,...values)=>strings.join('?').includes('unnest')?values[0].map(n=>({name:n,ready:true})):[],{transaction:async()=>{throw new Error('must not run');}});assert.equal(await schema.ensureSchema(none),false);});
await test('owner lead detail rejects bad ids before the database',async()=>{const r=await invoke('owner',{method:'GET',headers:{'x-admin-pin':'qa-only-pin'}});assert.equal(r.statusCode,200);const calls=[];globalThis.__qaSql=Object.assign(async(st,...v)=>{calls.push(st);return [];},{transaction:async q=>Promise.all(q)});const req={method:'GET',query:{lead:'1;drop'},url:'/api/owner?lead=1;drop',body:{},headers:{'x-admin-pin':'qa-only-pin','x-forwarded-for':'192.0.2.250'}};const res={statusCode:200,setHeader(){},status(n){this.statusCode=n;return this;},json(v){this.value=v;return this;}};await handlers.owner(req,res);assert.equal(res.statusCode,400);assert.equal(calls.length,0);});
const bizSql=(extra)=>(q,v)=>{ if(q.includes('FROM buyers WHERE token')) return [{id:7,business_name:'QA Plumbing',token:'qa-token-only-1234567890'}]; if(q.includes('FROM vr_business_settings')) return [{config:{}}]; return extra?extra(q,v):[]; };
const bizReq=(body,extra)=>invoke('business',{body,headers:{'x-portal-token':'qa-token-only-1234567890'},sql:bizSql(extra)});
await test('price list saves to this business only, with clean names and prices',async()=>{const r=await bizReq({action:'save_price_list',items:[{name:'  Drain cleaning ',price_cents:15000},{name:'',price_cents:''},{name:'drain cleaning',price_cents:1}]});assert.equal(r.statusCode,200);assert.deepEqual(r.value.price_list,[{name:'Drain cleaning',price_cents:15000}]);const w=r.calls.find(c=>/INSERT INTO vr_business_settings/.test(c.query));assert.ok(w,'saved');assert.equal(w.values[0],7);});
await test('price list rejects a bad price before writing',async()=>{const r=await bizReq({action:'save_price_list',items:[{name:'Labor',price_cents:-5}]});assert.equal(r.statusCode,400);assert.ok(r.calls.every(c=>!/INSERT INTO vr_business_settings/.test(c.query)));});
await test('complete and invoice in one tap creates the invoice for this business only',async()=>{const r=await bizReq({action:'job_status',id:'5',status:'completed',invoice:true,notify:false},q=>/UPDATE vr_jobs/.test(q)?[{id:5,status:'completed'}]:/INSERT INTO vr_invoices/.test(q)?[{id:9,status:'unpaid',created:true,total_cents:1000,paid_cents:0}]:[]);assert.equal(r.statusCode,200);assert.equal(r.value.invoice.id,9);const ins=r.calls.find(c=>/INSERT INTO vr_invoices/.test(c.query));assert.match(ins.query,/j\.buyer_id=\?/);assert.ok(ins.values.includes(7)&&ins.values.includes(5));});
console.log(`RESULT ${21-failures}/21 contracts passed`);
process.exitCode=failures?1:0;
