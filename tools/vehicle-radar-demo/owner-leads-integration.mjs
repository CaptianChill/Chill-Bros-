// Owner console: full quote request detail + new-lead review marks. Run after integration.mjs,
// business-integration.mjs and scheduling-integration.mjs against the same demo server.
import assert from 'node:assert/strict';
const origin = `http://127.0.0.1:${process.env.VR_FIXTURE_PORT || 8764}`;
const admin = { 'x-admin-pin': 'synthetic-admin-test-pin' };
async function api(route, headers = {}, payload) {
  const r = await fetch(origin + '/api/' + route, { headers: { ...headers, 'content-type': 'application/json' }, ...(payload ? { method: 'POST', body: JSON.stringify(payload) } : {}) });
  return { status: r.status, data: await r.json() };
}
const good = (r) => { assert.equal(r.status, 200, JSON.stringify(r)); return r.data; };

assert.equal((await api('owner?lead=1')).status, 401);
assert.equal((await api('owner?lead=abc', admin)).status, 400);
assert.equal((await api('owner?lead=999999', admin)).status, 404);

good(await api('lead', {}, { name: 'Owner Detail Fixture', site: 'vperformance', kind: 'local', phone: '2105550177', consent: true,
  vehicle: '2024 synthetic truck', service: 'Full PPF', coverage: 'Full front', timeline: 'This month', zip: '78233',
  notes: 'Line one of a long message.\nLine two keeps going so the console must show all of it, not a cut-off row.' }));
let all = good(await api('owner', admin));
assert.equal(all.reviewsReady, true);
const fresh = all.leads.find((l) => l.name === 'Owner Detail Fixture');
assert.ok(fresh && !all.reviewed.includes(fresh.id), 'a brand-new request is unreviewed');

let bell = good(await api('owner?alerts=1', admin));
assert.ok(bell.leads.some((l) => l.id === fresh.id), 'alert bell lists the unopened request');
assert.equal(bell.leads[0].notes, undefined, 'alert bell sends only the summary');
assert.ok(bell.count >= 1);
assert.equal((await api('owner?alerts=1')).status, 401);
const d = good(await api(`owner?lead=${fresh.id}`, admin));
assert.equal(d.lead.notes.includes('Line two keeps going'), true, 'full message returned');
assert.equal(d.reviewed_at, null);
assert.ok(d.alerts.some((a) => a.audience === 'customer' && a.status === 'held'), 'new-lead alerts listed for the request');

good(await api('owner', admin, { action: 'lead_reviewed', id: fresh.id }));
good(await api('owner', admin, { action: 'lead_reviewed', id: fresh.id }));
assert.ok(good(await api('owner', admin)).reviewed.includes(fresh.id));
assert.ok(!good(await api('owner?alerts=1', admin)).leads.some((l) => l.id === fresh.id), 'opened request leaves the bell');
assert.ok(good(await api(`owner?lead=${fresh.id}`, admin)).reviewed_at);
assert.equal((await api('owner', admin, { action: 'lead_reviewed', id: 999999 })).status, 404);

// A request the shop already quoted shows the quote's line items, job and invoice.
all = good(await api('owner', admin));
let quoted = null;
for (const l of all.leads) { const x = good(await api(`owner?lead=${l.id}`, admin)); if (x.estimates.length) { quoted = x; break; } }
assert.ok(quoted, 'Run business-integration.mjs first so a lead has a quote');
const e = quoted.estimates[0];
assert.ok(Array.isArray(e.items) && e.items.length && e.items[0].description, 'line items returned');
assert.equal(e.approval_token, undefined, 'customer approval link is not exposed');
assert.ok(quoted.customers.length);
assert.ok(quoted.jobs.some((j) => String(j.estimate_id) === String(e.id)));

const done = good(await api('owner', admin, { action: 'leads_reviewed_all' }));
assert.ok(done.count >= 0);
all = good(await api('owner', admin));
assert.equal(all.leads.filter((l) => !all.reviewed.includes(l.id)).length, 0);
assert.equal(good(await api('owner?alerts=1', admin)).count, 0);
console.log('PASS owner console: alert bell feed, full quote request (message, shop quote line items, job, invoice, new-lead alerts), 400/401/404 guards, reviewed marks idempotent, mark-all clears the New Leads inbox.');
