/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS harness transpiles the server module. */
/* Square relay for the owner's other apps: auth, allowed calls only, location pinned, return hosts checked.
 * Run: node --test scripts/square-relay.test.cjs
 */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const SECRET = 'relay-secret-relay-secret-relay-secret-123';

function load() {
  process.env.SQUARE_ACCESS_TOKEN = 'tok'; process.env.SQUARE_LOCATION_ID = 'LOCHOME'; process.env.SQUARE_RELAY_SECRET = SECRET;
  delete process.env.SQUARE_ENVIRONMENT; delete process.env.SQUARE_RELAY_RETURN_HOSTS;
  const file = path.join(ROOT, 'lib/chillbros/square-relay.ts');
  assert.ok(fs.existsSync(file), 'relay module exists');
  const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', out)((id) => (id === 'server-only' ? {} : require(id)), mod, mod.exports);
  return mod.exports;
}
const link = (over = {}) => ({ method: 'POST', path: '/v2/online-checkout/payment-links', payload: { idempotency_key: 'abcdef123456', quick_pay: { name: 'BookedUp bill', price_money: { amount: 34900, currency: 'USD' }, location_id: 'OTHER' }, checkout_options: { redirect_url: 'https://sa-ppf-wrap-quotes.vercel.app/bill?b=x&paid=1' }, ...over } });

test('rejects callers without the shared secret, and a short secret never works', async () => {
  const relay = load();
  const calls = []; global.fetch = async (...a) => { calls.push(a); return { status: 200, json: async () => ({}) }; };
  assert.equal((await relay.relaySquareCall(null, link())).status, 401);
  assert.equal((await relay.relaySquareCall('Bearer wrong', link())).status, 401);
  process.env.SQUARE_RELAY_SECRET = 'short';
  assert.equal((await relay.relaySquareCall('Bearer short', link())).status, 401);
  assert.equal(calls.length, 0, 'Square never called');
});

test('payment links are pinned to this location, USD, bounded amount, allowed return hosts only', async () => {
  const relay = load();
  const plan = relay.planRelayCall(link());
  assert.equal(plan.ok, true); assert.equal(plan.payload.quick_pay.location_id, 'LOCHOME'); assert.equal(plan.payload.checkout_options.allow_tipping, false);
  assert.equal(relay.planRelayCall(link({ checkout_options: { redirect_url: 'https://evil.example/x' } })).error, 'bad_redirect');
  assert.equal(relay.planRelayCall(link({ checkout_options: { redirect_url: 'http://sa-fix-list.vercel.app/' } })).error, 'bad_redirect');
  assert.equal(relay.planRelayCall(link({ quick_pay: { name: 'x', price_money: { amount: 50, currency: 'USD' } } })).error, 'bad_amount');
  assert.equal(relay.planRelayCall(link({ quick_pay: { name: 'x', price_money: { amount: 1000, currency: 'EUR' } } })).error, 'bad_currency');
});

test('only read-only lookups and payment links are allowed; nothing that moves money out', () => {
  const relay = load();
  assert.equal(relay.planRelayCall({ method: 'GET', path: '/v2/merchants/me' }).ok, true);
  assert.equal(relay.planRelayCall({ method: 'GET', path: '/v2/locations/main' }).path, '/v2/locations/LOCHOME');
  assert.equal(relay.planRelayCall({ method: 'GET', path: '/v2/orders/ORD123' }).ok, true);
  assert.equal(relay.planRelayCall({ method: 'GET', path: '/v2/payments/PAY123' }).ok, true);
  for (const bad of [{ method: 'POST', path: '/v2/refunds' }, { method: 'GET', path: '/v2/customers' }, { method: 'GET', path: '/v2/orders/../refunds' }, { method: 'DELETE', path: '/v2/payments/x' }, { method: 'POST', path: '/v2/payments' }])
    assert.equal(relay.planRelayCall(bad).ok, false, JSON.stringify(bad));
});

test('a valid call reaches Square with this app\'s token and returns Square\'s answer', async () => {
  const relay = load();
  let seen; global.fetch = async (url, init) => { seen = { url, init }; return { status: 200, json: async () => ({ payment_link: { url: 'https://square.link/u/abc', order_id: 'O1' } }) }; };
  const res = await relay.relaySquareCall('Bearer ' + SECRET, link());
  assert.equal(res.status, 200); assert.equal(res.body.payment_link.order_id, 'O1');
  assert.equal(seen.url, 'https://connect.squareup.com/v2/online-checkout/payment-links');
  assert.equal(seen.init.headers.Authorization, 'Bearer tok');
  assert.ok(!JSON.stringify(res.body).includes('tok"'), 'token never in the answer');
});

test('the relay route is reachable without a staff session (it checks its own secret)', () => {
  const proxy = fs.readFileSync(path.join(ROOT, 'proxy.ts'), 'utf8');
  assert.match(proxy, /"\/api\/square-relay"/, 'proxy.ts must list /api/square-relay as public, or every call is redirected to /sign-in');
});
