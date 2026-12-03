// FlowBrain endpoint: owner-only, off by default, and a wrong PIN spends the shared owner lockout.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { policyInput, salesPlan, publicHttps } from '../api/_flowbrain.js';

const asModule = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const util = (await fs.readFile(new URL('../api/_util.js', import.meta.url), 'utf8')).replace(/import\s*\{\s*neon\s*\}\s*from\s*['"]@neondatabase\/serverless['"];?/, 'const neon = () => globalThis.__fbSql;');
const source = (await fs.readFile(new URL('../api/flowbrain.js', import.meta.url), 'utf8'))
  .replace("'./_util.js'", JSON.stringify(asModule(util)))
  .replace("'./_intake.js'", JSON.stringify(new URL('../api/_intake.js', import.meta.url).href))
  .replace("'./_flowbrain.js'", JSON.stringify(new URL('../api/_flowbrain.js', import.meta.url).href));
const handler = (await import(asModule(source))).default;
let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; console.log('PASS ' + name); } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); } }
async function invoke(headers, body = {}, method = 'POST') {
  const calls = []; globalThis.__fbSql = async (s, ...v) => { calls.push(s.join('?')); return []; };
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.statusCode = n; return this; }, json(v) { this.value = v; return this; } };
  await handler({ method, headers, body }, res); return { ...res, calls };
}
process.env.ADMIN_PIN = 'flowbrain-test-only';
const policy = { approved: true, revision: 'r1', terms_reference: 'MSA-1', claims: ['Online booking'], offers: [{ id: 'growth', name: 'Growth', price_text: '$349/mo', scope: 'Setup' }] };

await test('off unless FLOWBRAIN_ENABLED=true, before any database call', async () => {
  delete process.env.FLOWBRAIN_ENABLED;
  const r = await invoke({ 'x-admin-pin': process.env.ADMIN_PIN, 'x-forwarded-for': '198.51.100.1' }, { action: 'plan' });
  assert.equal(r.statusCode, 503); assert.equal(r.calls.length, 0);
});
await test('wrong PIN rejected without touching the database', async () => {
  const r = await invoke({ 'x-admin-pin': 'nope', 'x-forwarded-for': '198.51.100.2' });
  assert.equal(r.statusCode, 401); assert.equal(r.calls.length, 0);
});
await test('repeated wrong PINs hit the shared owner lockout', async () => {
  let last; for (let i = 0; i < 11; i++) last = (await invoke({ 'x-admin-pin': 'guess' + i, 'x-forwarded-for': '198.51.100.3' })).statusCode;
  assert.equal(last, 429);
});
await test('policy needs explicit approval and unique offers', () => {
  assert.throws(() => policyInput({ ...policy, approved: false }));
  assert.throws(() => policyInput({ ...policy, offers: [policy.offers[0], policy.offers[0]] }));
  assert.equal(policyInput(policy).offers[0].price_text, '$349/mo');
});
await test('sales plan only uses approved offers and verified public sources', () => {
  const p = policyInput(policy);
  assert.throws(() => salesPlan({ business_name: 'A', industry: 'HVAC', pain: 'x', pain_point: 'slow quotes', offer_id: 'other' }, p));
  assert.throws(() => salesPlan({ business_name: 'A', industry: 'HVAC', pain_point: 'slow quotes', offer_id: 'growth', verified_facts: [{ owner_verified: true, text: 'x', source_url: 'http://10.0.0.1' }] }, p));
  const plan = salesPlan({ business_name: 'A', industry: 'HVAC', pain_point: 'slow quotes', offer_id: 'growth' }, p);
  assert.equal(plan.review_required, true); assert.match(plan.pitch, /\$349\/mo/);
});
await test('private and local addresses are never treated as public sources', () => {
  for (const u of ['http://example.com', 'https://localhost', 'https://192.168.1.5', 'https://172.20.0.1', 'https://a.local', 'https://u:p@example.com']) assert.equal(publicHttps(u), false, u);
  assert.equal(publicHttps('https://example.com/about'), true);
});
console.log(`RESULT ${pass}/${pass + fail} FlowBrain checks passed`); process.exitCode = fail ? 1 : 0;
