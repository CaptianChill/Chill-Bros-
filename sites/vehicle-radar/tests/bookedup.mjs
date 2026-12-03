// Unit checks for BookedUp billing math, Square mode switching, honest plan tags and shop web addresses. No network, no database.
import assert from 'node:assert/strict';
import { addMonths, billsDue, amounts, normalizeBilling, FOUNDING } from '../api/_billing.js';
import { plansWithStatus, PLANS } from '../api/_plans.js';
import { slugify, validSlug } from '../api/_shops.js';
import { followupSettings } from '../api/_followups.js';
import { commissionFor, RATES } from '../api/_commission.js';
let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } }
const saved = { ...process.env };
const resetEnv = () => { for (const k of Object.keys(process.env)) if (/^(SQUARE_|BOOKEDUP_SQUARE|NOTIFY_|RESEND_|TWILIO_)/.test(k)) delete process.env[k]; Object.assign(process.env, Object.fromEntries(Object.entries(saved).filter(([k]) => /^(SQUARE_|BOOKEDUP_SQUARE|NOTIFY_|RESEND_|TWILIO_)/.test(k)))); };

await test('rep commission: 20% setup, 12% recurring, 15% at 5+ paying clients, $50 on first Software-only payment', () => {
  assert.deepEqual(commissionFor({ kind: 'setup', amount_cents: 49900, plan: 'pro', firstPaid: true, payingClients: 1 }), { rate_bp: 2000, amount_cents: 9980 });
  assert.deepEqual(commissionFor({ kind: 'month', amount_cents: 34900, plan: 'pro', firstPaid: false, payingClients: 4 }), { rate_bp: 1200, amount_cents: 4188 });
  assert.deepEqual(commissionFor({ kind: 'month', amount_cents: 34900, plan: 'pro', firstPaid: false, payingClients: 5 }), { rate_bp: 1500, amount_cents: 5235 });
  assert.equal(commissionFor({ kind: 'month', amount_cents: 14900, plan: 'software', firstPaid: true, payingClients: 1 }).amount_cents, 1788 + RATES.software_first_cents);
  assert.equal(commissionFor({ kind: 'month', amount_cents: 14900, plan: 'software', firstPaid: false, payingClients: 1 }).amount_cents, 1788);
});
await test('month math keeps the billing day (31st → end of short months)', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(addMonths('2026-01-31', 2), '2026-03-31');
  assert.equal(addMonths('2026-12-15', 1), '2027-01-15'); assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
});
await test('monthly plan: setup fee + one bill per month started, only the latest two created', () => {
  const b = normalizeBilling({ plan: 'pro', cycle: 'month', start: '2026-01-10' });
  const due = billsDue(b, '2026-04-12');
  assert.deepEqual(due.map((x) => [x.kind, x.period, x.amount]), [['setup', '2026-01', 999], ['month', '2026-03-10', 499], ['month', '2026-04-10', 499]]);
  assert.equal(billsDue(b, '2026-01-09').length, 0, 'nothing before the start date');
});
await test('founding deal: $349 + $499 setup for 12 months, then the normal Growth price', () => {
  const b = normalizeBilling({ plan: 'pro', cycle: 'month', founding: true, start: '2026-01-05' });
  assert.equal(amounts(b).recurring, FOUNDING.price_month); assert.equal(amounts(b).setup, FOUNDING.setup_fee);
  assert.equal(billsDue(b, '2026-12-06').at(-1).amount, 349, 'month 12 still founding');
  assert.equal(billsDue(b, '2027-01-06').at(-1).amount, 499, 'month 13 is full price');
  assert.equal(normalizeBilling({ plan: 'starter', founding: true }).founding, false, 'founding is Growth only');
});
await test('yearly plan: 12 x yearly monthly price, yearly setup fee; waive setup works', () => {
  const b = normalizeBilling({ plan: 'starter', cycle: 'year', start: '2026-02-01' });
  assert.deepEqual(billsDue(b, '2026-02-01').map((x) => [x.kind, x.amount]), [['setup', 299], ['year', 247 * 12]]);
  assert.deepEqual(billsDue(normalizeBilling({ plan: 'starter', cycle: 'year', start: '2026-02-01', waive_setup: true }), '2026-02-01').map((x) => x.kind), ['year']);
  assert.equal(normalizeBilling({ plan: 'nope' }).error, 'Pick a plan first.');
});
await test('Square stays in test mode unless SQUARE_ENV is exactly "production"', async () => {
  resetEnv();
  const sq = await import('../api/_square.js?mode=' + Date.now());
  process.env.SQUARE_ENV = 'Production'; assert.equal(sq.squareEnv(), 'sandbox'); assert.equal(sq.squareHost(), 'https://connect.squareupsandbox.com');
  process.env.SQUARE_ENV = 'production'; assert.equal(sq.squareHost(), 'https://connect.squareup.com');
  process.env.SQUARE_SANDBOX_MERCHANTS_JSON = JSON.stringify({ 1: { access_token: 't', location_id: 'l', merchant_id: 'm' } });
  assert.equal(sq.merchantFor(1), null, 'sandbox keys are never used for real money');
  process.env.SQUARE_MERCHANTS_JSON = JSON.stringify({ 1: { access_token: 't', location_id: 'l', merchant_id: 'm' }, 2: { access_token: '' } });
  assert.equal(sq.merchantFor(1).merchant_id, 'm'); assert.equal(sq.merchantFor(2), null, 'incomplete entries ignored');
  assert.equal(sq.shopPaymentsReady(1), false, 'needs a webhook too');
  process.env.SQUARE_WEBHOOK_URL = 'https://x/api/square-webhook'; process.env.SQUARE_WEBHOOK_SIGNATURE_KEY = 'k';
  assert.equal(sq.shopPaymentsReady(1), true);
  assert.equal(sq.checkoutUrlOk('https://square.link/u/abc'), true); assert.equal(sq.checkoutUrlOk('https://squareupsandbox.com/x'), false, 'no sandbox links in production');
  assert.equal(sq.checkoutUrlOk('http://square.link/u/abc'), false); assert.equal(sq.checkoutUrlOk('https://evil.example/square.link'), false);
  process.env.SQUARE_MERCHANTS_JSON = JSON.stringify({ 1: { access_token: 't', location_id: 'l', merchant_id: 'm', webhook_signature_key: 'shopkey' } });
  assert.deepEqual(sq.webhookKeys().sort(), ['k', 'shopkey']);
  resetEnv();
});
await test('BookedUp billing can use the shared Chill Pros Square token (production only, ids read from Square)', async () => {
  resetEnv();
  const sq = await import('../api/_square.js?shared=' + Date.now());
  process.env.SQUARE_ACCESS_TOKEN = 'shared-token';
  assert.equal(sq.platformPaymentsReady(), false, 'the shared token is never used in sandbox mode');
  assert.equal(await sq.resolvePlatformMerchant(), null);
  process.env.SQUARE_ENV = 'production';
  assert.equal(sq.platformPaymentsReady(), true, 'ready without a webhook: bills are checked with Square on return');
  assert.equal(sq.platformMerchant(), null, 'ids unknown until Square is asked');
  const realFetch = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, init) => { calls.push([url, init.headers.Authorization]); return { ok: true, json: async () => ({ location: { id: 'LMAIN', merchant_id: 'MCHILL' } }) }; };
  try {
    const m = await sq.resolvePlatformMerchant();
    assert.deepEqual([m.location_id, m.merchant_id], ['LMAIN', 'MCHILL']);
    assert.equal(calls[0][0], 'https://connect.squareup.com/v2/locations/main'); assert.equal(calls[0][1], 'Bearer shared-token');
    await sq.resolvePlatformMerchant(); assert.equal(calls.length, 1, 'looked up once');
    assert.equal(sq.platformMerchant().merchant_id, 'MCHILL', 'known after lookup (webhook path)');
  } finally { globalThis.fetch = realFetch; }
  process.env.BOOKEDUP_SQUARE_JSON = JSON.stringify({ access_token: 'own', location_id: 'L2', merchant_id: 'M2' });
  assert.equal((await sq.resolvePlatformMerchant()).merchant_id, 'M2', 'a dedicated BookedUp account still wins');
  assert.equal(sq.platformPaymentsReady(), false, 'a dedicated account still needs its webhook');
  resetEnv();
});
await test('BookedUp billing can go through the Chill Pros Square relay without ever holding the token', async () => {
  resetEnv();
  const sq = await import('../api/_square.js?relay=' + Date.now());
  const secret = 'r'.repeat(40);
  process.env.SQUARE_RELAY_URL = 'https://chill-bros.vercel.app/api/square-relay'; process.env.SQUARE_RELAY_SECRET = secret;
  assert.equal(sq.platformConfigured(), false, 'never in sandbox mode');
  process.env.SQUARE_ENV = 'production';
  assert.equal(sq.platformPaymentsReady(), true);
  const realFetch = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body); calls.push({ url, auth: init.headers.Authorization, body });
    if (body.path.startsWith('/v2/locations/')) return { ok: true, json: async () => ({ location: { id: 'LHOME', merchant_id: 'MCHILL', status: 'ACTIVE', currency: 'USD' } }) };
    if (body.path === '/v2/merchants/me') return { ok: true, json: async () => ({ merchant: { id: 'MCHILL' } }) };
    return { ok: true, json: async () => ({ payment_link: { url: 'https://square.link/u/abc', order_id: 'O1' } }) };
  };
  try {
    const m = await sq.resolvePlatformMerchant();
    assert.deepEqual([m.location_id, m.merchant_id], ['LHOME', 'MCHILL']);
    assert.equal(await sq.verifyMerchant(m), true);
    const link = await sq.createPaymentLink(m, { key: 'k'.repeat(40), name: 'BookedUp: Pro', amount: 34900, note: 'n', redirect: 'https://sa-ppf-wrap-quotes.vercel.app/bill?b=x&paid=1' });
    assert.equal(link.order_id, 'O1');
    assert.ok(calls.every((c) => c.url === 'https://chill-bros.vercel.app/api/square-relay' && c.auth === 'Bearer ' + secret), 'every call goes to the relay with the shared secret');
    const post = calls.at(-1).body;
    assert.deepEqual([post.method, post.path, post.payload.quick_pay.location_id], ['POST', '/v2/online-checkout/payment-links', 'LHOME']);
    assert.equal(calls[0].body.method, 'GET'); assert.equal(calls[0].body.payload, undefined);
    globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: 'unauthorized' }) });
    await assert.rejects(sq.createPaymentLink(m, { key: 'k'.repeat(40), name: 'x', amount: 100 }), 'a refused relay call is an error, not a link');
  } finally { globalThis.fetch = realFetch; }
  process.env.SQUARE_RELAY_SECRET = 'short';
  assert.equal(sq.platformConfigured(), false, 'a short secret is not accepted');
  resetEnv();
});
await test('plan cards drop "(coming soon)" only for features that are really live', () => {
  const off = plansWithStatus({});
  assert.deepEqual(off, PLANS.map((p) => ({ ...p })), 'nothing live: tags stay');
  const on = plansWithStatus({ payments: true, email: true, sms: false });
  const all = on.flatMap((p) => p.includes);
  assert.ok(all.includes('Card payments online')); assert.ok(all.includes('Email updates to customers')); assert.ok(all.includes('Review requests and service reminders'));
  assert.ok(all.includes('Text updates to customers (coming soon)'), 'texts still off');
});
await test('shop web addresses are clean, unique-safe and never reserved', () => {
  assert.equal(slugify('Eastside Auto & Performance, LLC'), 'eastside-auto-and-performance-llc');
  assert.equal(slugify('Café Garage'), 'cafe-garage');
  assert.equal(validSlug('owner'), false); assert.equal(validSlug('-x'), false); assert.equal(validSlug('a-b-2'), true); assert.equal(validSlug('A'), false);
});
await test('follow-up settings are bounded and need an https review link', () => {
  assert.deepEqual(followupSettings({}), { review_url: '', review_delay_days: 1, reminder_months: 6, reminder_note: '' });
  assert.equal(followupSettings({ followups: { review_url: 'javascript:alert(1)' } }).review_url, '');
  assert.equal(followupSettings({ followups: { reminder_months: 99 } }).reminder_months, 6);
  assert.equal(followupSettings({ followups: { reminder_months: 0 } }).reminder_months, 0, 'zero turns reminders off');
});
console.log(`RESULT ${pass}/${pass + fail} BookedUp checks passed`);
process.exitCode = fail ? 1 : 0;
