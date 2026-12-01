// Guided shop launch: create a shop, save each setup step, and check that the saved hours,
// brand and plan reach the shop's portal, workspace and open booking slots.
import assert from 'node:assert/strict';
const origin = `http://127.0.0.1:${process.env.VR_FIXTURE_PORT || 8765}`;
const admin = { 'x-admin-pin': 'synthetic-admin-test-pin' };
async function api(route, headers = {}, payload) { const r = await fetch(origin + '/api/' + route, { headers: { ...headers, 'content-type': 'application/json' }, ...(payload ? { method: 'POST', body: JSON.stringify(payload) } : {}) }); return { status: r.status, data: await r.json() }; }
const good = (r) => { assert.equal(r.status, 200, JSON.stringify(r)); return r.data; };
const name = 'Synthetic Launch Garage ' + Date.now();
const { buyer } = good(await api('owner', admin, { action: 'create_buyer', business_name: name, services: ['Repair & maintenance'] }));
let list = good(await api('onboarding', admin));
assert.equal(list.plans.length, 4); assert.deepEqual(list.plans.map((p) => p.price_month), [149, 297, 499, 997]); assert.equal(list.setup_steps, 6);
const row = () => list.businesses.find((b) => b.id === buyer.id);
assert.ok(row().token, 'owner sees the portal token to send it');
const base = { buyer_id: buyer.id, business_name: name, services: ['Repair & maintenance', 'Diagnostics'], email: 'launch@example.test', modules: ['customers', 'estimates', 'jobs', 'invoices'] };
// Step 3: Tuesday-only hours, two bays, Mountain time.
const hours = { 0: null, 1: null, 2: [8, 12], 3: null, 4: null, 5: null, 6: null };
good(await api('onboarding', admin, { ...base, setup_step: 4, booking: { tz: 'America/Denver', hours, slot_minutes: 60, capacity: 2, min_notice_hours: 0, horizon_days: 14 }, business_hours: 'Tue 8a–12p' }));
list = good(await api('onboarding', admin));
assert.deepEqual(row().config.booking.hours['2'], [8, 12]); assert.equal(row().config.booking.capacity, 2); assert.equal(row().config.setup.step, 4); assert.equal(row().config.setup.done, false);
// Bad booking values are cleaned, not stored.
good(await api('onboarding', admin, { ...base, setup_step: 5, booking: { tz: 'Not/AZone', hours: { 2: [8, 12] }, slot_minutes: 7, capacity: 99 }, logo_url: '/brand/vp-logo-full-480.webp?v=10', brand_color: '#3ddcff', plan: 'pro' }));
list = good(await api('onboarding', admin));
assert.equal(row().config.booking.tz, 'America/Chicago'); assert.equal(row().config.booking.slot_minutes, 60); assert.equal(row().config.booking.capacity, 1);
assert.equal(row().config.plan, 'pro'); assert.equal(row().config.subscription_plan, 'Growth');
// Re-save the good calendar, then go live.
good(await api('onboarding', admin, { ...base, setup_step: 6, setup_done: true, booking: { tz: 'America/Denver', hours, slot_minutes: 60, capacity: 2, min_notice_hours: 0, horizon_days: 14 }, logo_url: '/brand/vp-logo-full-480.webp?v=10', brand_color: '#3ddcff', plan: 'pro' }));
list = good(await api('onboarding', admin));
assert.equal(row().config.setup.done, true); assert.ok(row().config.setup.launched_at);
assert.equal((await api('onboarding', admin, { ...base, logo_url: 'javascript:alert(1)' })).status, 400);
// The shop's own pages get its brand, and only its hours are bookable.
const shop = { 'x-portal-token': row().token };
const portal = good(await api('portal', shop));
assert.equal(portal.buyer.brand_color, '#3ddcff'); assert.equal(portal.buyer.logo_url, '/brand/vp-logo-full-480.webp?v=10'); assert.equal(portal.buyer.setup_done, true);
const ws = good(await api('business', shop));
assert.ok(ws.slots.length > 0, 'Tuesday slots exist');
for (const s of ws.slots) {
  const at = new Date(s.start || s.starts_at || s);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(at).map((x) => [x.type, x.value]));
  assert.equal(p.weekday, 'Tue'); assert.ok(Number(p.hour) >= 8 && Number(p.hour) < 12, `slot inside hours: ${at.toISOString()}`);
}
const owner = good(await api('owner', admin));
assert.equal(owner.pipeline.find((p) => p.buyer_id === buyer.id).setup.done, true, 'owner console sees setup status');
console.log('PASS shop launch: create → step progress saved → hours/tz/bays cleaned and stored → plan recorded → live; brand reaches portal; slots follow the shop\'s own hours; owner sees setup status.');
