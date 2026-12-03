// End-to-end checks for the local FlowHQ app (desktop/server.mjs) against an in-memory database.
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApp } from '../desktop/server.mjs';
import { FORMS } from '../api/_intake.js';

const port = 47891, base = `http://127.0.0.1:${port}`;
const app = createApp({ dbPath: ':memory:', port });
await new Promise(r => app.server.listen(port, '127.0.0.1', r));
let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; console.log('PASS ' + name); } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); } }
function agent() {
  let cookie = '';
  return async (path, body, extra = {}) => {
    const r = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: base }), ...(cookie ? { Cookie: cookie } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => null), text: r.headers.get('content-type') };
  };
}
const owner = agent(), rep = agent(), client = agent(), other = agent(), anon = agent();
const pw = 'correct horse battery';
const customer = FORMS.find(f => f.group === 'customer'), company = FORMS.find(f => f.group === 'company');
const answers = f => Object.fromEntries(f.sections.flatMap(s => s.fields).map(x => [x.id, x.required ? 'QA' : '']));
let clientId, otherId, msgId;

try {
  await test('pages and assets are served', async () => {
    for (const p of ['/', '/app.js', '/app.css']) { const r = await fetch(base + p); assert.equal(r.status, 200, p); }
  });
  await test('setup needs the private token', async () => {
    assert.equal((await owner('/api/auth/setup', { setup_token: 'nope', name: 'O', email: 'o@x.co', password: pw })).status, 403);
    assert.equal((await owner('/api/auth/setup', { setup_token: app.setupToken, name: 'Owner', email: 'owner@x.co', password: pw })).status, 200);
    assert.equal((await anon('/api/auth/setup', { setup_token: app.setupToken, name: 'X', email: 'x@x.co', password: pw })).status, 409);
  });
  await test('cross-site POST rejected', async () => {
    const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: '{}' });
    assert.equal(r.status, 403);
  });
  await test('owner creates accounts and invites', async () => {
    let r = await owner('/api/invites', { role: 'rep', email: 'rep@x.co' }); assert.equal(r.status, 200);
    assert.equal((await rep('/api/auth/join', { token: new URL(r.data.invitation).hash.split('=')[1], name: 'Rep', password: pw })).status, 200);
    const repId = (await owner('/api/dashboard')).data.reps[0].id;
    clientId = (await owner('/api/clients', { name: 'Acme Plumbing', rep_id: repId })).data.id;
    otherId = (await owner('/api/clients', { name: 'Other Co' })).data.id;
    r = await owner('/api/invites', { role: 'client', email: 'c@x.co', client_id: clientId });
    const tok = new URL(r.data.invitation).hash.split('=')[1];
    assert.equal((await client('/api/auth/join', { token: tok, name: 'Client', password: pw })).status, 200);
    assert.equal((await other('/api/auth/join', { token: tok, name: 'Reuse', password: pw })).status, 401, 'invite reuse');
  });
  await test('anonymous users are blocked', async () => { assert.equal((await anon('/api/dashboard')).status, 401); });
  await test('rep and client only see their own accounts', async () => {
    assert.deepEqual((await rep('/api/dashboard')).data.clients.map(c => c.id), [clientId]);
    assert.deepEqual((await client('/api/dashboard')).data.clients.map(c => c.id), [clientId]);
    assert.equal((await client('/api/client?id=' + otherId)).status, 404);
    assert.equal((await rep('/api/client?id=' + otherId)).status, 404);
  });
  await test('owner-only actions refused for others', async () => {
    assert.equal((await rep('/api/clients', { name: 'X' })).status, 403);
    assert.equal((await client('/api/invites', { role: 'rep', email: 'a@b.co' })).status, 403);
    assert.equal((await rep('/api/client/status', { client_id: clientId, status: 'intake', evidence: 'x' })).status, 403);
  });
  await test('stage rules enforced', async () => {
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'review', evidence: 'skip' })).status, 409);
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'intake', evidence: '' })).status, 400);
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'intake', evidence: 'Call done' })).status, 200);
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'review', evidence: 'x' })).status, 409, 'needs intake');
  });
  await test('client sends in a form; rep cannot; validation message shown', async () => {
    const body = { form_id: customer.id, version: customer.version, submission_key: randomUUID(), client_id: clientId, answers: answers(customer) };
    assert.equal((await rep('/api/intake', body)).status, 403);
    const bad = await client('/api/intake', { ...body, version: 'old' }); assert.equal(bad.status, 400); assert.match(bad.data.error, /changed/);
    assert.equal((await client('/api/intake', body)).status, 200);
    assert.equal((await client('/api/intake', body)).data.duplicate, true);
    assert.equal((await client('/api/intake', { ...body, submission_key: randomUUID(), form_id: company.id, version: company.version, answers: answers(company) })).status, 400);
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'review', evidence: 'Intake checked' })).status, 200);
  });
  await test('approval request flow and view tracking', async () => {
    msgId = (await rep('/api/messages', { client_id: clientId, target: 'client', subject: 'Approve plan', body: 'Please approve', approval: true })).data.id;
    assert.equal((await client('/api/messages', { client_id: clientId, target: 'client', subject: 's', body: 'b' })).status, 400);
    assert.equal((await client('/api/messages', { client_id: clientId, target: 'owner', subject: 's', body: 'b', approval: true })).status, 403);
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'approved', evidence: 'x' })).status, 409);
    assert.equal((await rep('/api/message/decision', { message_id: msgId, decision: 'approved' })).status, 403, 'sender cannot decide');
    const m = await client('/api/message?id=' + msgId); assert.equal(m.data.can_decide, true);
    assert.equal((await client('/api/message/decision', { message_id: msgId, decision: 'approved' })).status, 200);
    assert.equal((await client('/api/message/decision', { message_id: msgId, decision: 'declined' })).status, 409);
    const ev = (await owner('/api/dashboard')).data.events.map(e => e.kind);
    assert.ok(ev.includes('message_opened') && ev.includes('approval_decision') && ev.includes('intake_submitted'));
    assert.equal((await owner('/api/client/status', { client_id: clientId, status: 'approved', evidence: 'Client approved' })).status, 200);
  });
  await test('FlowBrain uses only the owner-approved list', async () => {
    const policy = { revision: 'r1', terms_reference: 'Draft v1', claims: ['Online booking page'], offers: [{ id: 'launch', name: 'Launch', price_text: '$297/mo', scope: 'Site' }], approved: true };
    assert.equal((await rep('/api/brain/policy', { policy })).status, 403);
    assert.equal((await owner('/api/brain/policy', { policy: { ...policy, approved: false } })).status, 400);
    assert.equal((await owner('/api/brain/policy', { policy })).status, 200);
    const plan = await rep('/api/brain/plan', { client_id: clientId, business_name: 'Acme', industry: 'plumbing', pain_point: 'missed calls', offer_id: 'launch' });
    assert.equal(plan.status, 200); assert.match(plan.data.pitch, /\$297\/mo/);
    assert.equal((await rep('/api/brain/plan', { client_id: clientId, business_name: 'Acme', industry: 'p', pain_point: 'x', offer_id: 'made-up' })).status, 400);
    assert.equal((await client('/api/brain/plan', { client_id: clientId })).status, 403);
  });
  await test('disabled user is signed out', async () => {
    const repId = (await owner('/api/dashboard')).data.reps[0].id;
    assert.equal((await owner('/api/users/disable', { user_id: repId })).status, 200);
    assert.equal((await rep('/api/dashboard')).status, 401);
  });
  await test('unknown host refused', async () => {
    // fetch() cannot override Host, so use a raw request (DNS-rebinding style).
    const status = await new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port, path: '/api/auth/status', headers: { Host: 'attacker.example' } }, r => { r.resume(); resolve(r.statusCode); }).on('error', reject));
    assert.equal(status, 403);
  });
} finally {
  await app.close();
}
console.log(`RESULT ${pass}/${pass + fail} desktop checks passed`);
process.exitCode = fail ? 1 : 0;
