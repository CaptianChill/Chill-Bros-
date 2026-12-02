// Unit checks for shop calendar math and the notification outbox. No network, no database.
import assert from 'node:assert/strict';
import { openSlots, bookingConfig, zonedTime, isOpenSlot, formatWhen } from '../api/_slots.js';
import { notify, buildMessages, e164, EVENTS } from '../api/_notify.js';
let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } }
const c = bookingConfig();
const monday8am = new Date('2026-12-07T14:00:00Z');
await test('slots follow shop hours in San Antonio time', () => {
  const s = openSlots({ now: monday8am, config: c });
  assert.equal(s[0], '2026-12-08T15:00:00.000Z'); // Tue 9:00 AM CST (12h notice skips Monday)
  assert.ok(s.every(x => new Date(x).getUTCDay() !== 0), 'closed Sundays');
  const sat = s.filter(x => formatWhen(x).startsWith('Sat'));
  assert.equal(formatWhen(sat[0]).endsWith('10:00 AM'), true, 'Saturday opens at 10');
});
await test('daylight saving handled', () => { assert.equal(zonedTime(2026, 7, 1, 9, 0, 'America/Chicago').toISOString(), '2026-07-01T14:00:00.000Z'); assert.equal(zonedTime(2026, 12, 1, 9, 0, 'America/Chicago').toISOString(), '2026-12-01T15:00:00.000Z'); });
await test('busy windows are removed, capacity respected', () => {
  const first = openSlots({ now: monday8am, config: c })[0];
  assert.equal(isOpenSlot(first, { now: monday8am, config: c, busy: [{ starts_at: first }] }), false);
  assert.equal(isOpenSlot(first, { now: monday8am, config: bookingConfig({ capacity: 2 }), busy: [{ starts_at: first }] }), true);
});
await test('bad settings fall back to defaults', () => { const b = bookingConfig({ slot_minutes: 7, capacity: -1, hours: { 1: [20, 3] }, tz: 'Mars/Base' }); assert.equal(b.slot_minutes, 60); assert.equal(b.capacity, 1); assert.deepEqual(b.hours[1], [9, 19]); assert.equal(b.tz, 'America/Chicago'); });
await test('every event has copy and phones normalize', () => {
  assert.equal(e164('(210) 857-3456'), '+12108573456'); assert.equal(e164('1-210-857-3456'), '+12108573456'); assert.equal(e164('123'), '');
  // Owner-only events (bill paid, test) need an owner inbox.
  const prevOwner = process.env.OWNER_NOTIFY_EMAIL; process.env.OWNER_NOTIFY_EMAIL = 'owner@example.com';
  try { for (const ev of EVENTS) assert.ok(buildMessages(ev, { customer: { name: 'Ana', phone: '2105550100', email: 'a@example.com' }, shop: { id: 1, phone: '2105550111', email: 's@example.com' }, title: 'X', link: 'https://x', startsAt: '2026-12-08T15:00:00Z', totalCents: 100 }).length, ev); }
  finally { if (prevOwner === undefined) delete process.env.OWNER_NOTIFY_EMAIL; else process.env.OWNER_NOTIFY_EMAIL = prevOwner; }
});
function fakeSql() { const calls = []; const f = async (strings, ...values) => { const q = strings.join('?'); calls.push({ q, values }); return /INSERT INTO vr_notifications/.test(q) ? [{ id: calls.length }] : []; }; f.calls = calls; return f; }
const ctx = { customer: { name: 'Ana Diaz', phone: '210-555-0100', email: 'ana@example.com' }, shop: { id: 1, business_name: 'V Performance' }, skipShop: true, title: 'Front PPF', totalCents: 189900, link: 'https://example.test/customer?token=t' };
await test('preview mode records but never calls a provider', async () => {
  delete process.env.NOTIFY_MODE; const sql = fakeSql(); let fetched = 0; globalThis.fetch = async () => { fetched++; };
  const r = await notify(sql, 'quote_sent', ctx, 'q1');
  assert.equal(fetched, 0); assert.equal(r.length, 2); assert.ok(sql.calls.every(c => c.values.includes('held') || !/INSERT/.test(c.q)));
});
await test('live mode sends email via Resend and text via Twilio, marks sent', async () => {
  Object.assign(process.env, { NOTIFY_MODE: 'live', RESEND_API_KEY: 're_test', NOTIFY_FROM_EMAIL: 'V Performance <shop@example.test>', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 'tok', TWILIO_FROM: '+12105550000' });
  const hits = []; globalThis.fetch = async (url, init) => { hits.push({ url: String(url), init }); return Response.json(String(url).includes('resend') ? { id: 'em_1' } : { sid: 'SM1' }); };
  const sql = fakeSql(); const r = await notify(sql, 'quote_sent', ctx, 'q2');
  assert.deepEqual(r.map(x => x.status).sort(), ['sent', 'sent']);
  const email = hits.find(h => h.url === 'https://api.resend.com/emails'), sms = hits.find(h => h.url.includes('api.twilio.com/2010-04-01/Accounts/AC1/Messages.json'));
  assert.ok(email && sms); assert.equal(JSON.parse(email.init.body).to[0], 'ana@example.com'); assert.match(sms.init.body.toString(), /To=%2B12105550100/);
  assert.ok(JSON.parse(email.init.body).html.includes('/brand/vp-logo-full-480.png'), 'branded email with logo');
});
await test('live mode without texting credentials marks text skipped, still emails', async () => {
  delete process.env.TWILIO_ACCOUNT_SID; globalThis.fetch = async () => Response.json({ id: 'em_2' });
  const r = await notify(fakeSql(), 'quote_sent', ctx, 'q3'); assert.deepEqual(r.map(x => x.status).sort(), ['sent', 'skipped']);
});
await test('provider outage never throws', async () => {
  process.env.TWILIO_ACCOUNT_SID = 'AC1'; globalThis.fetch = async () => { throw new Error('down'); };
  const r = await notify(fakeSql(), 'quote_sent', ctx, 'q4'); assert.deepEqual(r.map(x => x.status), ['failed', 'failed']);
  const broken = async () => { throw Object.assign(new Error('x'), { code: '42P01' }); };
  assert.deepEqual(await notify(broken, 'quote_sent', ctx, 'q5'), []);
});
await test('without Resend, owner and shop alerts go through the Chill Pros relay; customers never do', async () => {
  const keep = { ...process.env };
  for (const k of ['RESEND_API_KEY', 'NOTIFY_FROM_EMAIL', 'OWNER_NOTIFY_EMAIL', 'OWNER_NOTIFY_PHONE', 'TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM', 'TWILIO_MESSAGING_SERVICE_SID']) delete process.env[k];
  process.env.NOTIFY_MODE = 'live'; process.env.ALERT_RELAY_URL = 'https://chill-bros.vercel.app/api/alert-relay'; process.env.ALERT_RELAY_SECRET = 's'.repeat(40);
  const calls = []; globalThis.fetch = async (url, init) => { calls.push({ url, auth: init.headers.Authorization, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({ ok: true }) }; };
  try {
    const leadCtx = { customer: { name: 'Ana Ruiz', phone: '2105550100', email: 'ana@example.com' }, shop: { id: 7, business_name: 'Eastside Auto', email: 'shop@example.com', address: '', phone: '' }, service: 'Tint', shopName: 'Eastside Auto' };
    const r = await notify(fakeSql(), 'lead_received', leadCtx, 'relay1');
    assert.ok(calls.every(c => c.url === process.env.ALERT_RELAY_URL && c.auth === 'Bearer ' + 's'.repeat(40)), 'all via relay with the secret');
    assert.deepEqual(calls.map(c => c.body.kind).sort(), ['owner', 'shop']);
    assert.equal(calls.find(c => c.body.kind === 'shop').body.to, 'shop@example.com');
    assert.equal(calls.find(c => c.body.kind === 'owner').body.to, undefined, 'owner address is chosen by Chill Pros, not sent');
    assert.ok(!calls.some(c => JSON.stringify(c.body).includes('ana@example.com"')), 'customer email never relayed as a recipient');
    assert.equal(r.filter(x => x.status === 'sent').length, 2); assert.ok(r.some(x => x.status === 'skipped'), 'customer email skipped');
    process.env.ALERT_RELAY_SECRET = 'short';
    assert.equal(buildMessages('lead_received', leadCtx).some(m => m.audience === 'owner'), false, 'no relay, no owner inbox: owner alert not built');
  } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
});
await test('off mode does nothing', async () => { process.env.NOTIFY_MODE = 'off'; const sql = fakeSql(); assert.deepEqual(await notify(sql, 'quote_sent', ctx, 'q6'), []); assert.equal(sql.calls.length, 0); });
await test('another shop never sends V Performance details; V Performance keeps its own', () => {
  const base = { customer: { name: 'Ana', phone: '2105550100', email: 'a@example.com' }, skipShop: true, title: 'Tint', totalCents: 35000, link: 'https://x', startsAt: '2026-12-08T15:00:00Z', bookedBy: 'shop', scheduling: 'customer' };
  const other = { id: 77, business_name: 'Lone Star Tint', phone: '5125550111', address: '1 Main St, Austin, TX', hours: 'Mon–Fri 8–5', tz: 'America/Denver' };
  for (const ev of EVENTS) {
    const out = JSON.stringify(buildMessages(ev, { ...base, shop: other }));
    assert.ok(!/V Performance|O'Connor|O%27Connor|857-3456|Every repair/.test(out), `${ev} leaked V Performance details`);
    if (out.includes('"audience":"customer"')) assert.ok(out.includes('Lone Star Tint'), `${ev} names the shop`);
  }
  assert.match(JSON.stringify(buildMessages('job_booked', { ...base, shop: other })), /8:00 AM/, 'times in the shop time zone');
  const bare = JSON.stringify(buildMessages('job_booked', { ...base, shop: { id: 78, business_name: 'No Info Garage' } }));
  assert.ok(!/undefined|null\.|Get directions/.test(bare), 'no address means no directions button or blanks');
  const vp = JSON.stringify(buildMessages('job_booked', { ...base, shop: { id: 1, business_name: 'V Performance' } }));
  assert.ok(vp.includes("13850 O'Connor") && vp.includes('(210) 857-3456') && vp.includes('9:00 AM'));
});
console.log(`RESULT ${pass}/${pass + fail} scheduling/notification checks passed`);
process.exitCode = fail ? 1 : 0;
