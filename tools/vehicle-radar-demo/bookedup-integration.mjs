// BookedUp finish: per-shop website + quote routing, customer card payments (pay button, return check, webhook),
// review requests and reminders, BookedUp billing to shops (bills, pay by card, mark paid, cancel), plan card tags.
// Run against a fresh server started with VR_FAKE_SQUARE=1, after integration.mjs. Fake Square only: no real money, no real messages.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const origin = `http://127.0.0.1:${process.env.VR_FIXTURE_PORT || 8765}`;
const admin = { 'x-admin-pin': 'synthetic-admin-test-pin' };
const other = { 'x-portal-token': 'synthetic-vehicle-radar-other-owner' };
async function api(route, headers = {}, payload, method) {
  const r = await fetch(origin + '/api/' + route, { method: method || (payload ? 'POST' : 'GET'), headers: { ...headers, 'content-type': 'application/json' }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const good = (r) => { assert.equal(r.status, 200, JSON.stringify(r)); return r.data; };
const pass = [];
const step = (name) => pass.push(name);
const fakePay = async (order) => (await fetch(`${origin}/__fake-square/pay?order=${encodeURIComponent(order)}`)).json();
const signed = async (payload) => {
  const raw = JSON.stringify(payload);
  const sig = crypto.createHmac('sha256', 'fake-signature-key').update('https://fixture.test/api/square-webhook' + raw).digest('base64');
  const r = await fetch(origin + '/api/square-webhook', { method: 'POST', headers: { 'x-square-hmacsha256-signature': sig, 'content-type': 'application/json' }, body: raw });
  return { status: r.status, text: await r.text() };
};

// ---------- 0. Owner console: what's switched on, and plan cards stay honest in test mode
let O = good(await api('owner', admin));
assert.equal(O.status.payments.env, 'sandbox'); assert.equal(O.status.messages.mode, 'preview');
assert.ok(O.plans.find((p) => p.id === 'software').includes.includes('Card payments online (coming soon)'), 'sandbox keeps the coming soon tag');
assert.ok(O.plans.find((p) => p.id === 'pro').includes.includes('Review requests and service reminders (coming soon)'), 'messages off keeps the tag');
const sample = O.buyers.find((b) => b.business_name === 'Sample Shop'), vp = O.buyers.find((b) => b.business_name === 'V Performance');
assert.equal(O.links[vp.id].path, '/vperformance', 'V Performance keeps its own site');
step('owner status + honest plan tags');

// ---------- 1. Per-shop website and quote link
good(await api('onboarding', admin, { buyer_id: sample.id, business_name: 'Sample Shop', services: ['Brakes', 'Diagnostics'], phone: '(512) 555-0142', email: 'sample@example.test', address: '100 Main St, Austin, TX 78701', setup_step: 4, tagline: 'Honest brakes, fast.', followups: { review_url: 'https://g.page/r/sample/review', reminder_months: 6, review_delay_days: 0 } }));
let shop = good(await api('lead?shop=sample-shop'));
assert.equal(shop.shop.name, 'Sample Shop'); assert.equal(shop.shop.tagline, 'Honest brakes, fast.'); assert.ok(!('token' in shop.shop) && !('email' in shop.shop), 'no private fields');
assert.equal(good(await api('lead?shop=v-performance')).redirect, '/vperformance');
assert.equal((await api('lead?shop=nobody-here')).status, 404);
// Taken web address is refused.
assert.equal((await api('onboarding', admin, { buyer_id: vp.id, business_name: 'V Performance', services: ['PPF'], slug: 'sample-shop' })).status, 200, 'VP ignores slug');
const third = good(await api('owner', admin, { action: 'create_buyer', business_name: 'Slug Clash Garage', services: ['Brakes'] })).buyer;
assert.equal((await api('onboarding', admin, { buyer_id: third.id, business_name: 'Slug Clash Garage', services: ['Brakes'], slug: 'sample-shop' })).status, 409);
// Website lead goes straight to Sample Shop, never to V Performance.
good(await api('lead', { 'x-forwarded-for': '198.51.100.71' }, { business: 'sample-shop', kind: 'local', name: 'Web Lead Person', phone: '5125550177', email: 'webby@example.test', vehicle: '2019 Civic', service: 'Brakes', consent: true, source: 'quote form' }));
const sampleLeads = good(await api('portal', other)).leads;
const webLead = sampleLeads.find((l) => l.name === 'Web Lead Person');
assert.ok(webLead, 'lead on Sample Shop page'); assert.match(webLead.source, /^Sample Shop website \//);
assert.ok(!good(await api('portal', { 'x-portal-token': 'synthetic-vehicle-radar-vp-owner' })).leads.some((l) => l.name === 'Web Lead Person'), 'not on V Performance page');
assert.equal((await api('lead', { 'x-forwarded-for': '198.51.100.72' }, { business: 'not-a-shop', kind: 'local', name: 'X', phone: '5125550178', consent: true })).status, 400);
const portal = good(await api('portal', other));
assert.match(portal.buyer.site.site, /\/s\/sample-shop$/);
step('shop website + quote link routes leads to that shop');

// ---------- 2. Customer pays the shop online (Sample Shop has no Square account: pay at the shop)
const cust = good(await api('business', other, { action: 'convert_lead', lead_id: webLead.id })).customer;
const est = good(await api('business', other, { action: 'create_estimate', customer_id: cust.id, title: 'Front brakes', items: [{ description: 'Pads and rotors', quantity: 1, unit_price_cents: 42000 }], deposit_cents: 10000, request_key: 'bu-' + Date.now() })).estimate;
let doc = good(await api('customer?kind=estimate', { 'x-customer-token': est.approval_token }));
assert.equal(doc.pay.ready, false, 'shop without Square: no pay button');
assert.equal((await api('square-checkout', { 'x-customer-token': est.approval_token }, { kind: 'estimate', id: est.id, amount_cents: 10000 })).status, 409, 'must approve first');
good(await api('customer', { 'x-customer-token': est.approval_token }, { action: 'approve', name: 'Web Lead Person', consent: true }));
assert.equal((await api('square-checkout', { 'x-customer-token': est.approval_token }, { kind: 'estimate', id: est.id, amount_cents: 10000 })).status, 503, 'not connected = no charge');
step('shop without card account refuses checkout, no charge');

// V Performance has a (fake) Square account: full online flow with the return check (no webhook).
const vpTok = { 'x-portal-token': 'synthetic-vehicle-radar-vp-owner' };
good(await api('lead', { 'x-forwarded-for': '198.51.100.80' }, { business: 'vperformance', kind: 'local', name: 'Card Payer', phone: '2105550180', email: 'payer@example.test', vehicle: '2022 Model 3', service: 'PPF', consent: true, source: 'quote' }));
const vpLead = good(await api('portal', vpTok)).leads.find((l) => l.name === 'Card Payer');
const c2 = good(await api('business', vpTok, { action: 'convert_lead', lead_id: vpLead.id })).customer;
const e2 = good(await api('business', vpTok, { action: 'create_estimate', customer_id: c2.id, title: 'Full front PPF', items: [{ description: 'PPF', quantity: 1, unit_price_cents: 150000 }], deposit_cents: 30000, request_key: 'bu2-' + Date.now() })).estimate;
good(await api('customer', { 'x-customer-token': e2.approval_token }, { action: 'approve', name: 'Card Payer', consent: true }));
doc = good(await api('customer?kind=estimate', { 'x-customer-token': e2.approval_token }));
assert.equal(doc.pay.ready, true); assert.equal(doc.pay.mode, 'sandbox');
const dep = good(await api('square-checkout', { 'x-customer-token': e2.approval_token }, { kind: 'estimate', id: e2.id, amount_cents: 30000 }));
const depOrder = dep.url.split('/').pop();
const depInfo = (await fakePay(depOrder)).order;
assert.match(depInfo.redirect, /\/customer\?token=.+&paid=1$/, 'Square sends the customer back to their page');
assert.match(depInfo.name, /^SANDBOX TEST — V Performance: deposit for Full front PPF/);
assert.equal(good(await api('square-checkout', { 'x-customer-token': e2.approval_token }, { action: 'check', kind: 'estimate', id: e2.id })).paid, true);
doc = good(await api('customer?kind=estimate', { 'x-customer-token': e2.approval_token }));
assert.equal(Number(doc.record.deposit_paid_cents), 30000, 'deposit recorded from Square, no webhook needed');
// A second check is harmless.
assert.equal(good(await api('square-checkout', { 'x-customer-token': e2.approval_token }, { action: 'check', kind: 'estimate', id: e2.id })).paid, false);
step('deposit: pay button → Square → return check marks it paid');

// Job, invoice, pay the balance through the webhook path.
const job = good(await api('business', vpTok, { action: 'schedule_job', estimate_id: e2.id, scheduled_at: '2026-12-09T15:00:00Z' })).job;
good(await api('business', vpTok, { action: 'job_status', id: job.id, status: 'in_progress' }));
good(await api('business', vpTok, { action: 'job_status', id: job.id, status: 'completed' }));
const inv = good(await api('business', vpTok, { action: 'create_invoice', job_id: job.id })).invoice;
doc = good(await api('customer?kind=invoice', { 'x-customer-token': inv.invoice_token }));
assert.equal(doc.pay.ready, true); assert.equal(doc.record.total_cents - doc.record.paid_cents, 120000);
const bal = good(await api('square-checkout', { 'x-customer-token': inv.invoice_token }, { kind: 'invoice', id: inv.id, amount_cents: 120000 }));
assert.equal((await api('square-checkout', { 'x-customer-token': inv.invoice_token }, { kind: 'invoice', id: inv.id, amount_cents: 999999 })).status, 409, 'cannot overpay');
// Same link on a double tap.
assert.equal(good(await api('square-checkout', { 'x-customer-token': inv.invoice_token }, { kind: 'invoice', id: inv.id, amount_cents: 120000 })).url, bal.url);
const balOrder = bal.url.split('/').pop();
// Forged webhook is refused; wrong merchant is refused; real one pays.
const bad = await fetch(origin + '/api/square-webhook', { method: 'POST', headers: { 'x-square-hmacsha256-signature': 'nope', 'content-type': 'application/json' }, body: JSON.stringify({ type: 'payment.updated', merchant_id: 'MER1', data: { object: { payment: { id: 'PAY1', order_id: balOrder } } } }) });
assert.equal(bad.status, 403);
assert.equal((await signed({ type: 'payment.updated', merchant_id: 'MER2', data: { object: { payment: { id: balOrder.replace('ORD', 'PAY'), order_id: balOrder } } } })).status, 409);
assert.equal((await signed({ type: 'payment.updated', merchant_id: 'MER1', data: { object: { payment: { id: balOrder.replace('ORD', 'PAY'), order_id: balOrder } } } })).status, 200);
doc = good(await api('customer?kind=invoice', { 'x-customer-token': inv.invoice_token }));
assert.equal(doc.record.status, 'paid'); assert.equal(Number(doc.record.paid_cents), 150000);
step('invoice: pay button → Square → signed webhook marks it paid; forged/wrong-account refused');

// ---------- 3. Review request + service reminder (VP has review link? set it, delay 0)
good(await api('onboarding', admin, { buyer_id: vp.id, business_name: 'V Performance', services: ['PPF'], followups: { review_url: 'https://g.page/r/vp/review', reminder_months: 6, review_delay_days: 0 } }));
// Paid before the link was saved: the review was scheduled with the old delay. Run the daily job; a fresh paid job proves delay 0.
const lead3 = (good(await api('lead', { 'x-forwarded-for': '198.51.100.81' }, { business: 'vperformance', kind: 'local', name: 'Review Person', phone: '2105550181', email: 'review@example.test', service: 'Tint', consent: true, source: 'q' })), good(await api('portal', vpTok)).leads.find((l) => l.name === 'Review Person'));
const c3 = good(await api('business', vpTok, { action: 'convert_lead', lead_id: lead3.id })).customer;
const e3 = good(await api('business', vpTok, { action: 'create_estimate', customer_id: c3.id, title: 'Window tint', items: [{ description: 'Tint', quantity: 1, unit_price_cents: 30000 }], request_key: 'bu3-' + Date.now() })).estimate;
good(await api('business', vpTok, { action: 'approve_estimate', id: e3.id, approved_name: 'Review Person' }));
const j3 = good(await api('business', vpTok, { action: 'schedule_job', estimate_id: e3.id, scheduled_at: '2026-12-10T15:00:00Z' })).job;
good(await api('business', vpTok, { action: 'job_status', id: j3.id, status: 'in_progress' }));
good(await api('business', vpTok, { action: 'job_status', id: j3.id, status: 'completed' }));
const i3 = good(await api('business', vpTok, { action: 'create_invoice', job_id: j3.id })).invoice;
good(await api('business', vpTok, { action: 'record_payment', id: i3.id, amount_cents: 30000, method: 'cash' }));
O = good(await api('owner', admin));
assert.ok(O.followups.some((f) => Number(f.buyer_id) === vp.id && f.kind === 'reminder' && f.status === 'scheduled'), 'reminder scheduled');
let run = good(await api('daily', admin, {}));
assert.ok(run.followups_sent >= 1, JSON.stringify(run));
const msgs = good(await api('portal', vpTok)).schedule.messages;
const review = msgs.find((m) => m.event === 'review_request' && m.recipient === 'review@example.test');
assert.ok(review, 'review request in the message log'); assert.equal(review.status, 'held', 'preview mode holds it'); assert.match(review.body, /g\.page\/r\/vp\/review/);
run = good(await api('daily', admin, {}));
assert.equal(run.followups_sent, 0, 'never sent twice');
step('paid job → review request next run (held in preview) + reminder scheduled, no double send');

// ---------- 4. BookedUp bills the shop
assert.equal((await api('daily', {}, {})).status, 401, 'daily run needs the PIN');
assert.equal((await api('daily', {}, null, 'GET')).status, 401, 'cron needs CRON_SECRET');
const r1 = good(await api('owner', admin, { action: 'start_billing', id: sample.id, plan: 'pro', cycle: 'month', founding: true, start: new Date().toISOString().slice(0, 10) }));
assert.equal(r1.created, 2, 'setup fee + first month'); assert.equal(r1.billing.founding, true);
O = good(await api('owner', admin));
let bills = O.bills.filter((b) => Number(b.buyer_id) === sample.id);
const setupBill = bills.find((b) => b.kind === 'setup'), monthBill = bills.find((b) => b.kind === 'month');
assert.equal(setupBill.amount_cents, 49900); assert.equal(monthBill.amount_cents, 34900); assert.match(monthBill.description, /founding price/);
// Saving again creates nothing new.
assert.equal(good(await api('owner', admin, { action: 'start_billing', id: sample.id, plan: 'pro', cycle: 'month', founding: true, start: r1.billing.start })).created, 0);
// Shop sees the bill on its page, and the bill message went to the shop (held).
const pb = good(await api('portal', other)).buyer.bills;
assert.equal(pb.length, 2);
assert.ok(good(await api('portal', other)).schedule.messages.some((m) => m.event === 'bill_sent'), 'bill message logged for the shop');
// Bill page: pay by card through BookedUp's (fake) Square, back from checkout → check → paid.
const bt = { 'x-bill-token': monthBill.bill_token };
let bill = good(await api('bill', bt));
assert.equal(bill.bill.status, 'open'); assert.equal(bill.pay.ready, true); assert.equal(bill.bill.business_name, 'Sample Shop');
assert.equal((await api('bill', { 'x-bill-token': 'x'.repeat(30) })).status, 404);
const pay = good(await api('bill', bt, { action: 'pay' }));
const billOrder = pay.url.split('/').pop();
const billInfo = (await fakePay(billOrder)).order;
assert.equal(billInfo.loc, 'LOC2', 'paid into BookedUp\'s account, not the shop\'s');
assert.match(billInfo.redirect, /\/bill\?b=.+&paid=1$/);
assert.equal(good(await api('bill', bt, { action: 'check' })).paid, true);
bill = good(await api('bill', bt));
assert.equal(bill.bill.status, 'paid'); assert.equal(bill.bill.paid_method, 'card_online'); assert.ok(bill.bill.receipt_url);
assert.equal((await api('bill', bt, { action: 'pay' })).status, 409, 'paid bill cannot be paid again');
// Setup fee paid by check, from the console.
good(await api('owner', admin, { action: 'bill_paid', id: setupBill.id, method: 'check' }));
assert.equal((await api('owner', admin, { action: 'bill_paid', id: setupBill.id, method: 'check' })).status, 409);
assert.equal((await api('owner', admin, { action: 'bill_void', id: setupBill.id })).status, 409, 'paid bill cannot be cancelled');
// Third shop: yearly, setup waived, then cancelled.
good(await api('onboarding', admin, { buyer_id: third.id, business_name: 'Slug Clash Garage', services: ['Brakes'], slug: 'slug-clash' }));
const r3 = good(await api('owner', admin, { action: 'start_billing', id: third.id, plan: 'starter', cycle: 'year', waive_setup: true, start: new Date().toISOString().slice(0, 10) }));
assert.equal(r3.created, 1);
O = good(await api('owner', admin));
const yearBill = O.bills.find((b) => Number(b.buyer_id) === third.id);
assert.equal(yearBill.amount_cents, 247 * 12 * 100); assert.equal(yearBill.kind, 'year');
// Webhook pays a BookedUp bill too (signed, BookedUp's merchant).
const yb = good(await api('bill', { 'x-bill-token': yearBill.bill_token }, { action: 'pay' }));
const yOrder = yb.url.split('/').pop();
assert.equal((await signed({ type: 'payment.updated', merchant_id: 'MER1', data: { object: { payment: { id: yOrder.replace('ORD', 'PAY'), order_id: yOrder } } } })).status, 409, 'shop account cannot pay a BookedUp bill');
assert.equal((await signed({ type: 'payment.updated', merchant_id: 'MER2', data: { object: { payment: { id: yOrder.replace('ORD', 'PAY'), order_id: yOrder } } } })).status, 200);
assert.equal(good(await api('bill', { 'x-bill-token': yearBill.bill_token })).bill.status, 'paid');
// Pause, founding count, cancel flow.
good(await api('owner', admin, { action: 'pause_billing', id: third.id, paused: true }));
O = good(await api('owner', admin));
assert.equal(O.pipeline.find((p) => Number(p.buyer_id) === third.id).billing.paused, true);
assert.equal((await api('owner', admin, { action: 'start_billing', id: 999999 })).status, 404);
step('BookedUp billing: setup + founding month, card pay (return check + webhook), check payment, yearly, pause');

// ---------- 5. Test message and new owner actions are PIN-guarded
assert.equal((await api('owner', {}, { action: 'test_message' })).status, 401);
good(await api('owner', admin, { action: 'test_message' }));
step('owner test message');

console.log('PASS BookedUp finish: ' + pass.join('; ') + '. Fake Square only, messages held in preview.');
