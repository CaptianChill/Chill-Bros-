// FlowHQ API tests. Run against a fresh local server: node tests/api.test.mjs http://localhost:4310
// (start one with the dev harness; the setup token there is "dev-setup-token").
const base = process.argv[2] || 'http://localhost:4310';
const jar = {};
let passed = 0, failed = 0;
async function call(who, path, body, expectStatus = 200) {
  const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Origin: base, Cookie: jar[who] || '' }, body: body ? JSON.stringify(body) : undefined });
  const c = r.headers.get('set-cookie'); if (c) jar[who] = c.split(';')[0];
  const d = await r.json().catch(() => ({}));
  if (r.status !== expectStatus) throw Error(`${who} ${path}: expected ${expectStatus}, got ${r.status} ${d.error || ''}`);
  return d;
}
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + ' -> ' + e.message); }
}
const ok = (cond, msg) => { if (!cond) throw Error(msg); };
const PW = 'Test-Password-2026';
const uuid = () => crypto.randomUUID();

let ids = {}, form, answers;
await test('owner setup needs the private token', async () => {
  await call('x', '/api/auth/setup', { setup_token: 'wrong', name: 'Owner', email: 'owner@t.dev', password: PW }, 403);
  await call('owner', '/api/auth/setup', { setup_token: 'dev-setup-token', name: 'Owner', email: 'owner@t.dev', password: PW });
  await call('x', '/api/auth/setup', { setup_token: 'dev-setup-token', name: 'Again', email: 'o2@t.dev', password: PW }, 409);
});
await test('requests from another site are refused', async () => {
  const r = await fetch(base + '/api/clients', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example', Cookie: jar.owner }, body: '{"name":"x"}' });
  ok(r.status === 403, 'cross-site POST got ' + r.status);
});
await test('invite links work once and create salesperson + client logins', async () => {
  const rep = await call('owner', '/api/invites', { role: 'rep', email: 'rep@t.dev' });
  const token = rep.invitation.split('#invite=')[1];
  await call('rep', '/api/auth/join', { token, name: 'Rep', password: PW });
  await call('x', '/api/auth/join', { token, name: 'Again', password: PW }, 401);
  const { reps } = await call('owner', '/api/dashboard');
  ids.rep = reps[0].id;
  ids.a = (await call('owner', '/api/clients', { name: 'Account A', rep_id: ids.rep })).id;
  ids.b = (await call('owner', '/api/clients', { name: 'Account B' })).id;
  const cl = await call('owner', '/api/invites', { role: 'client', email: 'client@t.dev', client_id: ids.a });
  await call('client', '/api/auth/join', { token: cl.invitation.split('#invite=')[1], name: 'Client', password: PW });
});
await test('client only sees their own account; salesperson only assigned ones', async () => {
  const c = await call('client', '/api/dashboard'); ok(c.clients.length === 1 && c.clients[0].id === ids.a, 'client sees ' + c.clients.length);
  const r = await call('rep', '/api/dashboard'); ok(r.clients.length === 1 && r.clients[0].id === ids.a, 'rep sees ' + r.clients.length);
  await call('client', '/api/client?id=' + ids.b, undefined, 404);
  await call('rep', '/api/client?id=' + ids.b, undefined, 404);
});
await test('PRIVACY: private salesperson->owner message subjects never reach the client feed', async () => {
  await call('rep', '/api/messages', { client_id: ids.a, target: 'owner', subject: 'SECRET margin question', body: 'internal', approval: true });
  const c = await call('client', '/api/dashboard');
  ok(!JSON.stringify(c.events).includes('SECRET'), 'client feed leaks the private subject');
  const o = await call('owner', '/api/dashboard'); ok(JSON.stringify(o.events).includes('SECRET'), 'owner should see it');
});
await test('PRIVACY: client->owner message subjects do not reach the salesperson feed', async () => {
  await call('client', '/api/messages', { client_id: ids.a, target: 'owner', subject: 'PRIVATE note to owner', body: 'hi' });
  const r = await call('rep', '/api/dashboard'); ok(!JSON.stringify(r.events).includes('PRIVATE note'), 'rep feed leaks client->owner subject');
});
await test('PRIVACY: stage-change notes stay with staff', async () => {
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'intake', evidence: 'INTERNAL evidence note' });
  const c = await call('client', '/api/dashboard'); ok(!JSON.stringify(c.events).includes('INTERNAL evidence'), 'client sees internal evidence');
});
await test('PRIVACY: clients cannot read approved prices and claims', async () => {
  await call('client', '/api/brain/policy', undefined, 403);
  await call('rep', '/api/brain/policy');
});
await test('stage gates: no skipping, Review needs an intake, Approved needs an approval', async () => {
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'approved', evidence: 'x' }, 409);
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'review', evidence: 'x' }, 409);
  ({ forms: [form] } = await call('client', '/api/forms'));
  answers = {}; for (const f of form.sections.flatMap(s => s.fields)) if (f.required) answers[f.id] = 'Answer';
  await call('client', '/api/intake', { form_id: form.id, version: form.version, client_id: ids.a, answers, submission_key: uuid() });
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'review', evidence: 'Intake checked' });
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'approved', evidence: 'x' }, 409);
});
await test('intake activity names the account and is visible to the client', async () => {
  const c = await call('client', '/api/dashboard');
  ok(c.events.some(e => e.subject.startsWith('Account A: ') && e.kind === 'intake_submitted'), 'missing account name on intake event');
});
await test('salespeople cannot fill in a client intake; same submission key is not double-counted', async () => {
  await call('rep', '/api/intake', { form_id: form.id, version: form.version, client_id: ids.a, answers, submission_key: uuid() }, 403);
  const key = uuid();
  const first = await call('client', '/api/intake', { form_id: form.id, version: form.version, client_id: ids.a, answers, submission_key: key });
  const again = await call('client', '/api/intake', { form_id: form.id, version: form.version, client_id: ids.a, answers, submission_key: key });
  ok(again.duplicate && again.id === first.id, 'duplicate submission created a second record');
});
await test('approvals: only the intended recipient decides, once', async () => {
  const { messages } = await call('owner', '/api/client?id=' + ids.a);
  const m = messages.find(x => x.subject.startsWith('SECRET'));
  ok(m.sender_name === 'Rep' && m.sender_role === 'rep', 'message list should say who sent it');
  await call('rep', '/api/message/decision', { message_id: m.id, decision: 'approved' }, 403);
  await call('owner', '/api/message/decision', { message_id: m.id, decision: 'approved' });
  await call('owner', '/api/message/decision', { message_id: m.id, decision: 'declined' }, 409);
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'approved', evidence: 'Owner decision alone is insufficient' }, 409);
  const first = await call('owner', '/api/messages', { client_id: ids.a, target: 'client', subject: 'Client scope approval', body: 'Review this scope.', approval: true });
  await call('client', '/api/message/decision', { message_id: first.id, decision: 'approved' });
  const latest = await call('owner', '/api/messages', { client_id: ids.a, target: 'client', subject: 'Updated scope approval', body: 'Review the latest scope.', approval: true });
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'approved', evidence: 'Old client approval cannot bypass latest request' }, 409);
  await call('client', '/api/message/decision', { message_id: latest.id, decision: 'approved' });
  await call('owner', '/api/client/status', { client_id: ids.a, status: 'approved', evidence: 'Latest scope approved by client' });
});
await test('messages to a salesperson need one assigned; no messaging yourself', async () => {
  await call('owner', '/api/messages', { client_id: ids.b, target: 'rep', subject: 's', body: 'b' }, 400);
  await call('owner', '/api/messages', { client_id: ids.a, target: 'owner', subject: 's', body: 'b' }, 400);
});
await test('owner can rename an account and change its salesperson', async () => {
  await call('rep', '/api/client/update', { client_id: ids.b, name: 'Hack' }, 403);
  await call('owner', '/api/client/update', { client_id: ids.b, name: 'Account B2', rep_id: ids.rep });
  const r = await call('rep', '/api/dashboard'); ok(r.clients.some(c => c.name === 'Account B2'), 'reassigned account not visible to rep');
  await call('owner', '/api/client/update', { client_id: ids.b, rep_id: null });
  const r2 = await call('rep', '/api/dashboard'); ok(!r2.clients.some(c => c.id === ids.b), 'unassigned account still visible');
});
await test('change password: needs the current one and signs out other devices', async () => {
  jar.rep2 = undefined; await call('rep2', '/api/auth/login', { email: 'rep@t.dev', password: PW });
  await call('rep', '/api/auth/password', { current_password: 'wrong-password-x', new_password: 'New-Password-2026' }, 401);
  await call('rep', '/api/auth/password', { current_password: PW, new_password: 'short' }, 400);
  await call('rep', '/api/auth/password', { current_password: PW, new_password: 'New-Password-2026' });
  await call('rep', '/api/dashboard');
  await call('rep2', '/api/dashboard', undefined, 401);
  await call('x', '/api/auth/login', { email: 'rep@t.dev', password: PW }, 401);
  await call('rep', '/api/auth/login', { email: 'rep@t.dev', password: 'New-Password-2026' });
});
await test('owner reset link: works once, sets a new password, signs the person in', async () => {
  const { client_users } = await call('owner', '/api/dashboard');
  ok(client_users.length === 1 && client_users[0].client_name === 'Account A', 'owner should see client logins');
  await call('rep', '/api/users/reset', { user_id: client_users[0].id }, 403);
  const { link } = await call('owner', '/api/users/reset', { user_id: client_users[0].id });
  const token = link.split('#reset=')[1];
  await call('client', '/api/auth/reset', { token, password: 'short' }, 400);
  await call('client', '/api/auth/reset', { token, password: 'Reset-Password-2026' });
  await call('x', '/api/auth/reset', { token, password: 'Another-Password-26' }, 401);
  await call('client', '/api/dashboard');
});
await test('turning access off signs them out; turning it back on lets them in', async () => {
  const { client_users } = await call('owner', '/api/dashboard');
  await call('owner', '/api/users/disable', { user_id: client_users[0].id });
  await call('client', '/api/dashboard', undefined, 401);
  await call('client', '/api/auth/login', { email: 'client@t.dev', password: 'Reset-Password-2026' }, 401);
  await call('owner', '/api/users/enable', { user_id: client_users[0].id });
  await call('client', '/api/auth/login', { email: 'client@t.dev', password: 'Reset-Password-2026' });
});
await test('sign-in locks after 10 wrong passwords', async () => {
  for (let i = 0; i < 10; i++) await call('x', '/api/auth/login', { email: 'owner@t.dev', password: 'wrong-' + i }, 401);
  await call('x', '/api/auth/login', { email: 'owner@t.dev', password: PW }, 429);
});
await test('clients cannot use FlowBrain or owner actions', async () => {
  await call('client', '/api/brain/plan', { client_id: ids.a }, 403);
  await call('client', '/api/clients', { name: 'x' }, 403);
  await call('client', '/api/invites', { role: 'rep', email: 'a@b.co' }, 403);
  await call('rep', '/api/client/status', { client_id: ids.a, status: 'onboarding', evidence: 'x' }, 403);
});
await test('Lead Hub: owner only, close a sale, founding count, assign a job lead', async () => {
  await call('rep', '/api/leads?kind=prospect', undefined, 403);
  await call('client', '/api/leads', { name: 'X' }, 403);
  const { id } = await call('owner', '/api/leads', { name: 'Test Mechanic', phone: '210-555-0100', lane: 'no_site', need: 'website', rating: 4.9, reviews: 120 });
  await call('owner', '/api/leads', { name: 'Test Mechanic', phone: '210-555-0100' }, 409);
  await call('owner', '/api/lead/update', { lead_id: id, stage: 'closed' }, 400);
  await call('owner', '/api/lead/update', { lead_id: id, stage: 'interested', notes: 'wants a demo' });
  const before = await call('owner', '/api/leads?kind=prospect&stage=interested');
  ok(before.rows.some(r => r.id === id && r.notes === 'wants a demo'), 'update not saved');
  const spots = before.plans.find(p => p.id === 'fix_founding').spots_left;
  const c = await call('owner', '/api/lead/close', { lead_id: id, plan: 'fix_founding', create_account: true });
  ok(c.client_id, 'no account created');
  await call('owner', '/api/lead/close', { lead_id: id, plan: 'launch' }, 409);
  const after = await call('owner', '/api/leads?kind=prospect&stage=closed');
  ok(after.plans.find(p => p.id === 'fix_founding').spots_left === spots - 1, 'founding count did not drop');
  ok(after.totals.mrr === 8900 && after.totals.upfront === 0, 'totals wrong');
  const j = await call('owner', '/api/leads', { kind: 'job', name: 'Walk-in cooler down', phone: '210-555-0199' });
  await call('owner', '/api/lead/update', { lead_id: j.id, assigned_client: c.client_id });
  const jobs = await call('owner', '/api/leads?kind=job&stage=assigned');
  ok(jobs.rows.some(r => r.id === j.id && r.assigned_client === c.client_id), 'assignment not saved');
  ok(after.customers.length >= 1, 'customer list empty');
  const dash = await call('owner', '/api/dashboard');
  ok(dash.events.some(e => e.subject.startsWith('Closed: Test Mechanic')), 'no closed event');
  const repDash = await call('rep', '/api/dashboard');
  ok(!repDash.events.some(e => e.subject.startsWith('Closed:')), 'rep sees owner sales');
});
await test('Lead bot: sync needs its key, grades leads, posts only solid ones', async () => {
  const send = (key, body) => fetch(base + '/api/hub/ingest', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-flowhq-key': key }, body: JSON.stringify(body) });
  ok((await send('wrong', { source: 'revenue_radar', rows: [] })).status === 403, 'ingest without key allowed');
  const rows = [
    { kind: 'job', source_ref: 'r1', name: 'Solid Diner', category: 'Refrigeration', phone: '(210) 555-0123', contact_name: 'Ana', address: '1 Main', summary: 'Walk-in down', score: '84' },
    { kind: 'job', source_ref: 'r2', name: 'Weak Lead', category: 'Other trades' },
    { kind: 'job', source_ref: 'r3', name: 'Blocked Lead', phone: '210-555-0999', dnc: 1 }];
  const r = await (await send('dev-sync-key', { source: 'revenue_radar', rows })).json();
  ok(r.rows === 3 && r.graded, 'ingest failed ' + JSON.stringify(r));
  const again = await (await send('dev-sync-key', { source: 'revenue_radar', rows })).json();
  ok(again.ok && again.rows <= 3, 're-sync failed');
  const dupes = (await call('owner', '/api/leads?kind=job&stage=available&view=all')).rows.filter(x => x.name === 'Solid Diner').length;
  ok(dupes === 1, 're-sync should update, not duplicate');
  const posted = await call('owner', '/api/leads?kind=job&stage=available');
  ok(posted.rows.some(x => x.name === 'Solid Diner') && !posted.rows.some(x => ['Weak Lead', 'Blocked Lead'].includes(x.name)), 'posted view wrong');
  const all = await call('owner', '/api/leads?kind=job&stage=available&view=all');
  ok(all.rows.some(x => x.name === 'Weak Lead' && x.tier === 'weak'), 'backend view missing weak lead');
  const cat = await call('owner', '/api/leads?kind=job&stage=available&category=Refrigeration');
  ok(cat.rows.length === 1, 'category filter wrong');
  await call('rep', '/api/hub/grade', {}, 403);
  ok((await call('owner', '/api/hub/grade', {})).tiers, 'grader did not report');
});
await test('Campaigns: owner only, 10 at a time, Find 10, sent leads leave the list', async () => {
  await call('rep', '/api/campaign/counts', undefined, 403);
  await call('client', '/api/campaign/find', { campaign: 'seeking', targets: ['seeking'] }, 403);
  for (let i = 0; i < 12; i++) await call('owner', '/api/leads', { name: `Busy Plumber ${i}`, phone: `210-555-02${String(i).padStart(2, '0')}`, email: `p${i}@plumb${i}.dev`, lane: 'hot', need: 'website', notes: 'looking for customers' });
  await call('owner', '/api/hub/grade', {});
  const a = await call('owner', '/api/campaign/audience?campaign=seeking&step=1&targets=seeking');
  ok(a.rows.length === 10 && a.total === 12, `expected 10 of 12, got ${a.rows.length} of ${a.total}`);
  const b = await call('owner', '/api/campaign/audience?campaign=seeking&step=1&offset=10&targets=seeking');
  ok(b.rows.length === 2, 'next 10 page wrong');
  const f = await call('owner', '/api/campaign/find', { campaign: 'seeking', targets: ['seeking'] });
  ok(f.added === 0 && Array.isArray(f.did), 'find with 10+ ready should not run bots');
  await call('owner', '/api/campaign/find', { campaign: 'x', targets: ['nope'] }, 400);
  await call('owner', '/api/campaign/sent', { lead_id: a.rows[0].id, campaign: 'seeking', step: 1, channel: 'email' });
  const c = await call('owner', '/api/campaign/audience?campaign=seeking&step=1&targets=seeking');
  ok(c.total === 11 && !c.rows.some(r => r.id === a.rows[0].id), 'sent lead still listed');
  const counts = await call('owner', '/api/campaign/counts');
  ok(counts.counts.seeking?.email === 11, 'counts wrong ' + JSON.stringify(counts.counts));
});
await test('Salespeople: owner sends leads, rep works them, others cannot', async () => {
  await call('client', '/api/my-leads', undefined, 403);
  await call('rep', '/api/leads/assign', { rep_id: ids.rep, count: 3 }, 403);
  const s = await call('owner', '/api/leads/assign', { rep_id: ids.rep, count: 3 });
  ok(s.sent === 3, 'sent ' + s.sent);
  const m = await call('rep', '/api/my-leads');
  ok(m.rows.length === 3 && m.rows[0].offer, 'rep sees ' + m.rows.length);
  await call('rep', '/api/my-leads/update', { id: m.rows[0].id, result: 'interested', note: 'call back Monday' });
  const m2 = await call('rep', '/api/my-leads');
  ok(m2.rows.find(r => r.id === m.rows[0].id).stage === 'interested', 'stage not saved');
  await call('rep', '/api/my-leads/update', { id: 999999, result: 'called' }, 404);
});
await test('sales system: next-step dates, due list, referred by, scorecard', async () => {
  await call('rep', '/api/leads/due', null, 403);
  const { id } = await call('owner', '/api/leads', { name: 'Due Test Plumbing', phone: '210-555-0199', address: '1 Main St' });
  await call('owner', '/api/lead/update', { lead_id: id, stage: 'checked', referred_by: 'Supply house Joe' });
  const { lead } = await call('owner', '/api/leads?kind=prospect&stage=checked&view=all&id=' + id);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(lead.next_at || ''), 'stage change did not set a default next-step date');
  ok(lead.referred_by === 'Supply house Joe', 'referred_by not saved');
  await call('owner', '/api/lead/update', { lead_id: id, next_at: '2020-01-01' });
  const due = await call('owner', '/api/leads/due');
  ok(due.rows.some(r => r.id === id), 'overdue lead missing from due list');
  await call('owner', '/api/lead/update', { lead_id: id, stage: 'lost', lost_reason: 'Has someone' });
  const l2 = (await call('owner', '/api/leads?kind=prospect&stage=lost&view=all&id=' + id)).lead;
  ok(l2.lost_reason === 'Has someone' && l2.next_at > due.today, 'not-now reason or come-back date missing');
  const c = await call('owner', '/api/scorecard');
  ok(c.week.checks >= 1 && c.week.not_now >= 1 && c.referred >= 1, 'scorecard did not count moves: ' + JSON.stringify(c.week));
});
await test('chat box: own account only; client requests reach the owner; owner chat is not forwarded', async () => {
  await call('client', '/api/assistant?client_id=' + ids.b, undefined, 404);
  await call('client', '/api/assistant', { client_id: ids.b, text: 'hi' }, 404);
  await call('client', '/api/assistant', { client_id: ids.a, text: '   ' }, 400);
  const before = (await call('owner', '/api/client?id=' + ids.a)).messages.length;
  const r = await call('client', '/api/assistant', { client_id: ids.a, text: 'Please add our new phone number 210-555-0100 to the site' });
  ok(r.reply && r.request, 'client chat was not filed: ' + JSON.stringify(r));
  const after = (await call('owner', '/api/client?id=' + ids.a)).messages;
  ok(after.length === before + 1 && after[0].target === 'owner' && after[0].sender_role === 'client', 'owner did not get the chat request');
  const mine = (await call('client', '/api/client?id=' + ids.a)).messages; ok(mine.some(m => m.id === after[0].id), 'client cannot see own filed request');
  const { chat } = await call('client', '/api/assistant?client_id=' + ids.a);
  ok(chat.length === 2 && chat[0].role === 'user' && chat[1].role === 'assistant', 'chat history wrong');
  const o = await call('owner', '/api/assistant', { client_id: ids.a, text: 'Where does this account stand?' });
  ok(!o.request, 'owner chat should not file a message to the owner');
  ok((await call('owner', '/api/client?id=' + ids.a)).messages.length === after.length, 'owner chat created a message');
  await call('rep', '/api/assistant', { client_id: ids.a, text: 'Client wants a call Tuesday after 2' });
  ok((await call('rep', '/api/assistant?client_id=' + ids.a)).chat.length === 6, 'staff should see the whole account chat');
  const seen = (await call('client', '/api/assistant?client_id=' + ids.a)).chat;
  ok(seen.length === 2 && !JSON.stringify(seen).includes('Tuesday after 2') && !JSON.stringify(seen).includes('account stand'), 'client sees staff chat');
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
