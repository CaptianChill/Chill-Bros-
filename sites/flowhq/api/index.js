// FlowHQ web API. Ported from the local review app (desktop/server.mjs) to Vercel + Neon Postgres.
// Every route, permission rule and stage gate matches the local version.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { q, one } from '../lib/db.js';
import { FORMS, validateSubmission } from '../lib/intake.js';
import { policyInput, salesPlan, researchBusiness } from '../lib/flowbrain.js';

const hash = x => createHash('sha256').update(x).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const clean = (x, n = 1000) => typeof x === 'string' ? x.trim().slice(0, n) : '';
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const checked = fn => { try { return fn(); } catch (e) { if (e.status) throw e; fail(400, e.message); } };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STAGES = ['prospect', 'intake', 'review', 'approved', 'onboarding', 'launch_ready'];

async function event(client, kind, subject, attention = 0, audience = 'staff') {
  await q('INSERT INTO events(client_id,kind,subject,attention,audience) VALUES($1,$2,$3,$4,$5)', client, kind, subject, attention, audience);
}
// Who may see activity about a message. Mirrors visibleMessage() so private subjects never leak.
async function messageAudience(m) {
  const sender = (await one('SELECT role FROM users WHERE id=$1', m.sender_id))?.role;
  if (sender === 'client') return m.target === 'owner' ? 'owner_client' : 'all';
  if (m.target === 'client') return 'all';
  if (m.target === 'rep' || sender === 'rep') return 'staff';
  return 'owner';
}
// all: everyone on the account · staff: owner + salesperson · owner_client: owner + client · owner: owner only
const AUDIENCE = { owner: ['all', 'staff', 'owner_client', 'owner'], rep: ['all', 'staff'], client: ['all', 'owner_client'] };
const hashPassword = password => { const salt = randomBytes(16).toString('hex'); return { salt, digest: scryptSync(password, salt, 64).toString('hex') }; };
const goodPassword = p => typeof p === 'string' && p.length >= 12 && p.length <= 128;
async function canClient(user, id) {
  if (user.role === 'owner') return true;
  if (user.role === 'client') return user.client_id === id;
  return Boolean(await one('SELECT id FROM clients WHERE id=$1 AND rep_id=$2', id, user.id));
}
async function requireClient(user, id) {
  if (!Number.isSafeInteger(id) || !(await canClient(user, id))) fail(404, 'Account not found.');
  return (await one('SELECT * FROM clients WHERE id=$1', id)) || fail(404, 'Account not found.');
}
async function visibleMessage(user, m) {
  if (user.role === 'owner') return true;
  return (await canClient(user, m.client_id)) && (m.sender_id === user.id || m.target === user.role || (user.role === 'rep' && m.target === 'client'));
}
const owner = user => { if (user.role !== 'owner') fail(403, 'Owner access required.'); };

async function createUser(email, name, password, role, client) {
  email = clean(email, 160).toLowerCase(); name = clean(name, 120);
  if (!EMAIL.test(email) || !name || typeof password !== 'string' || password.length < 12 || password.length > 128)
    fail(400, 'Enter a name, valid email and password of 12 to 128 characters.');
  if (await one('SELECT id FROM users WHERE email=$1', email)) fail(409, 'That email already has an account.');
  const { salt, digest } = hashPassword(password);
  const { id } = await one('INSERT INTO users(email,name,salt,password_hash,role,client_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', email, name, salt, digest, role, client);
  await q('INSERT INTO preferences(user_id) VALUES($1)', id);
  return id;
}
async function session(res, id) {
  const token = secret();
  await q('INSERT INTO sessions VALUES($1,$2,$3)', hash(token), id, Date.now() + 8 * 3600000);
  res.setHeader('Set-Cookie', `flowhq_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const json = (status, data) => res.status(status).json(data);
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const url = new URL(req.url, `https://${host}`);
    if (!['GET', 'POST'].includes(req.method)) fail(405, 'Method not allowed.');
    let b = {};
    if (req.method === 'POST') {
      if (req.headers.origin !== `https://${host}`) fail(403, 'Open this request from FlowHQ.');
      if (!String(req.headers['content-type']).startsWith('application/json')) fail(415, 'JSON required.');
      b = req.body;
      if (!b || typeof b !== 'object' || Array.isArray(b)) fail(400, 'Invalid request.');
      if (JSON.stringify(b).length > 80000) fail(413, 'Request is too large.');
    }
    const path = url.pathname;
    const ready = Boolean(await one("SELECT id FROM users WHERE role='owner'"));
    if (path === '/api/auth/status' && req.method === 'GET') return json(200, { setup_required: !ready });
    if (path === '/api/auth/setup' && req.method === 'POST') {
      if (ready) fail(409, 'Owner account already exists.');
      const expected = process.env.FLOWHQ_SETUP_TOKEN;
      if (!expected || typeof b.setup_token !== 'string' || !timingSafeEqual(Buffer.from(hash(b.setup_token)), Buffer.from(hash(expected))))
        fail(403, 'Use the private first-run setup link.');
      const id = await createUser(b.email, b.name, b.password, 'owner', null);
      await session(res, id); return json(200, { ok: true });
    }
    if (path === '/api/auth/join' && req.method === 'POST') {
      // Claim the invite atomically so it can only be used once.
      const invite = await one('UPDATE invites SET used_at=now()::text WHERE token_hash=$1 AND used_at IS NULL AND expires_at>$2 RETURNING *', hash(String(b.token || '')), Date.now());
      if (!invite) fail(401, 'This invitation is invalid or expired.');
      try { const id = await createUser(invite.email, b.name, b.password, invite.role, invite.client_id); await session(res, id); return json(200, { ok: true }); }
      catch (e) { await q('UPDATE invites SET used_at=NULL WHERE token_hash=$1', invite.token_hash); throw e; }
    }
    if (path === '/api/auth/reset' && req.method === 'POST') {
      if (!goodPassword(b.password)) fail(400, 'Use a password of 12 to 128 characters.');
      const r = await one('UPDATE password_resets SET used_at=now()::text WHERE token_hash=$1 AND used_at IS NULL AND expires_at>$2 RETURNING user_id', hash(String(b.token || '')), Date.now());
      if (!r || !(await one('SELECT id FROM users WHERE id=$1 AND active=1', r.user_id))) fail(401, 'This reset link is invalid or expired.');
      const { salt, digest } = hashPassword(b.password);
      await q('UPDATE users SET salt=$1,password_hash=$2 WHERE id=$3', salt, digest, r.user_id);
      await q('DELETE FROM sessions WHERE user_id=$1', r.user_id);
      await session(res, r.user_id); return json(200, { ok: true });
    }
    if (path === '/api/auth/login' && req.method === 'POST') {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const key = clean(b.email, 160).toLowerCase(), attemptKey = ip + ':' + key, since = Date.now() - 600000;
      await q('DELETE FROM login_attempts WHERE at<$1', since);
      await q('DELETE FROM sessions WHERE expires_at<$1', Date.now());
      await q('DELETE FROM invites WHERE expires_at<$1', Date.now() - 7 * 86400000);
      await q('DELETE FROM password_resets WHERE expires_at<$1', Date.now() - 7 * 86400000);
      const { n } = await one('SELECT count(*)::int n FROM login_attempts WHERE key=$1', attemptKey);
      if (n >= 10) fail(429, 'Too many sign-in attempts. Try again in 10 minutes.');
      await q('INSERT INTO login_attempts VALUES($1,$2)', attemptKey, Date.now());
      if (typeof b.password !== 'string' || b.password.length > 128) fail(401, 'Email or password is incorrect.');
      const u = await one('SELECT * FROM users WHERE email=$1 AND active=1', key);
      const digest = scryptSync(b.password, u?.salt || 'invalid-user-salt', 64);
      if (!u || !timingSafeEqual(digest, Buffer.from(u.password_hash, 'hex'))) fail(401, 'Email or password is incorrect.');
      await q('DELETE FROM login_attempts WHERE key=$1', attemptKey);
      await session(res, u.id); return json(200, { ok: true });
    }
    const cookie = String(req.headers.cookie || '').match(/(?:^|;\s*)flowhq_session=([A-Za-z0-9_-]+)/)?.[1];
    const user = cookie ? await one('SELECT u.id,u.name,u.email,u.role,u.client_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2 AND u.active=1', hash(cookie), Date.now()) : null;
    if (!user) fail(401, 'Sign in to FlowHQ.');

    if (path === '/api/auth/logout' && req.method === 'POST') {
      await q('DELETE FROM sessions WHERE token_hash=$1', hash(cookie));
      res.setHeader('Set-Cookie', 'flowhq_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
      return json(200, { ok: true });
    }
    if (path === '/api/dashboard' && req.method === 'GET') {
      const clients = user.role === 'owner' ? await q('SELECT * FROM clients ORDER BY id DESC')
        : user.role === 'rep' ? await q('SELECT * FROM clients WHERE rep_id=$1 ORDER BY id DESC', user.id)
        : await q('SELECT * FROM clients WHERE id=$1', user.client_id);
      const ids = new Set(clients.map(c => c.id));
      const events = (await q('SELECT * FROM events ORDER BY id DESC LIMIT 500'))
        .filter(e => AUDIENCE[user.role].includes(e.audience) && (e.client_id === null ? user.role === 'owner' : ids.has(e.client_id))).slice(0, 50);
      const pref = await one('SELECT * FROM preferences WHERE user_id=$1', user.id);
      const reps = user.role === 'owner' ? await q("SELECT id,name,email,active FROM users WHERE role='rep' ORDER BY id") : [];
      const client_users = user.role === 'owner' ? await q("SELECT u.id,u.name,u.email,u.active,u.client_id,c.name client_name FROM users u LEFT JOIN clients c ON c.id=u.client_id WHERE u.role='client' ORDER BY u.id") : [];
      return json(200, { user, clients, events, preferences: pref, reps, client_users, notification_count: events.filter(e => e.id > pref.seen_event && e.attention).length });
    }
    if (path === '/api/preferences' && req.method === 'POST') {
      const { latest } = await one('SELECT coalesce(max(id),0)::int latest FROM events');
      if (b.mark_seen) await q('UPDATE preferences SET seen_event=$1 WHERE user_id=$2', latest, user.id);
      await q('UPDATE preferences SET notify_open=$1 WHERE user_id=$2', b.notify_open === true ? 1 : 0, user.id);
      return json(200, { ok: true });
    }
    if (path === '/api/clients' && req.method === 'POST') {
      owner(user); const name = clean(b.name, 160); if (!name) fail(400, 'Enter the business name.');
      const rep = Number(b.rep_id) || null;
      if (rep && !(await one("SELECT id FROM users WHERE id=$1 AND role='rep' AND active=1", rep))) fail(400, 'Choose an active salesperson.');
      const { id } = await one('INSERT INTO clients(name,rep_id) VALUES($1,$2) RETURNING id', name, rep);
      await event(id, 'client_created', `New account: ${name}`); return json(200, { id });
    }
    if (path === '/api/client/update' && req.method === 'POST') {
      owner(user); const c = await requireClient(user, Number(b.client_id));
      const name = clean(b.name, 160) || c.name;
      const rep = b.rep_id === undefined ? c.rep_id : Number(b.rep_id) || null;
      if (rep && !(await one("SELECT id FROM users WHERE id=$1 AND role='rep' AND active=1", rep))) fail(400, 'Choose an active salesperson.');
      await q('UPDATE clients SET name=$1,rep_id=$2 WHERE id=$3', name, rep, c.id);
      if (name !== c.name) await event(c.id, 'client_updated', `${c.name} renamed to ${name}`);
      if (rep !== c.rep_id) await event(c.id, 'client_updated', `${name}: salesperson ${rep ? 'assigned' : 'removed'}`);
      return json(200, { ok: true });
    }
    if (path === '/api/client/status' && req.method === 'POST') {
      owner(user); const c = await requireClient(user, Number(b.client_id));
      if (!STAGES.includes(b.status) && b.status !== 'cancelled') fail(400, 'Choose a valid stage.');
      if (b.status !== 'cancelled' && STAGES.indexOf(b.status) !== STAGES.indexOf(c.status) + 1) fail(409, 'Move one stage at a time after its checks pass.');
      if (!clean(b.evidence, 1500)) fail(400, 'Record the evidence supporting this stage change.');
      if (b.status === 'review' && !(await one('SELECT id FROM intakes WHERE client_id=$1', c.id))) fail(409, 'A customer intake must be submitted before review.');
      if (b.status === 'approved' && !(await one("SELECT id FROM messages WHERE client_id=$1 AND approval=1 AND decision='approved'", c.id))) fail(409, 'A recipient approval is required.');
      await q(`UPDATE clients SET status=$1,updated_at=to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"') WHERE id=$2`, b.status, c.id);
      await event(c.id, 'stage_changed', `${c.name}: ${b.status}. ${clean(b.evidence, 1500)}`); return json(200, { ok: true });
    }
    if (path === '/api/invites' && req.method === 'POST') {
      owner(user); if (!['rep', 'client'].includes(b.role)) fail(400, 'Choose salesperson or client access.');
      const email = clean(b.email, 160).toLowerCase(); if (!EMAIL.test(email)) fail(400, 'Enter the intended recipient email.');
      const client = b.role === 'client' ? Number(b.client_id) : null;
      if (b.role === 'client' && !client) fail(400, 'Choose an account.');
      if (client) await requireClient(user, client);
      const token = secret();
      await q('INSERT INTO invites VALUES($1,$2,$3,$4,$5,NULL)', hash(token), b.role, client, email, Date.now() + 48 * 3600000);
      return json(200, { invitation: `https://${host}/#invite=${token}`, expires_in_hours: 48, delivery: 'Not sent. Copy the link and send it to them yourself.' });
    }
    if (path === '/api/users/disable' && req.method === 'POST') {
      owner(user); const id = Number(b.user_id);
      if (id === user.id || !(await one('SELECT id FROM users WHERE id=$1', id))) fail(400, 'Choose another account.');
      await q('UPDATE users SET active=0 WHERE id=$1', id); await q('DELETE FROM sessions WHERE user_id=$1', id);
      return json(200, { ok: true });
    }
    if (path === '/api/users/enable' && req.method === 'POST') {
      owner(user); const u = await one("SELECT id FROM users WHERE id=$1 AND role<>'owner'", Number(b.user_id));
      if (!u) fail(400, 'Choose another account.');
      await q('UPDATE users SET active=1 WHERE id=$1', u.id); return json(200, { ok: true });
    }
    if (path === '/api/users/reset' && req.method === 'POST') {
      owner(user); const u = await one('SELECT id,active FROM users WHERE id=$1', Number(b.user_id));
      if (!u || !u.active) fail(400, 'Choose an active account.');
      const token = secret();
      await q('INSERT INTO password_resets VALUES($1,$2,$3,NULL)', hash(token), u.id, Date.now() + 24 * 3600000);
      return json(200, { link: `https://${host}/#reset=${token}`, expires_in_hours: 24, delivery: 'Not sent. Copy the link and send it to them yourself.' });
    }
    if (path === '/api/auth/password' && req.method === 'POST') {
      const row = await one('SELECT salt,password_hash FROM users WHERE id=$1', user.id);
      if (typeof b.current_password !== 'string' || b.current_password.length > 128 || !timingSafeEqual(scryptSync(b.current_password, row.salt, 64), Buffer.from(row.password_hash, 'hex'))) fail(401, 'Your current password is incorrect.');
      if (!goodPassword(b.new_password)) fail(400, 'Use a new password of 12 to 128 characters.');
      const { salt, digest } = hashPassword(b.new_password);
      await q('UPDATE users SET salt=$1,password_hash=$2 WHERE id=$3', salt, digest, user.id);
      await q('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', user.id, hash(cookie));
      return json(200, { ok: true });
    }
    if (path === '/api/client' && req.method === 'GET') {
      const c = await requireClient(user, Number(url.searchParams.get('id')));
      const all = await q('SELECT m.id,m.client_id,m.sender_id,m.target,m.subject,m.approval,m.decision,m.created_at,u.name sender_name,u.role sender_role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.client_id=$1 ORDER BY m.id DESC', c.id);
      const messages = []; for (const m of all) if (await visibleMessage(user, m)) messages.push(m);
      const intakes = (await q('SELECT id,form_id,version,answers,created_at FROM intakes WHERE client_id=$1 ORDER BY id DESC', c.id)).map(i => ({ ...i, answers: JSON.parse(i.answers) }));
      return json(200, { client: c, messages, intakes });
    }
    if (path === '/api/messages' && req.method === 'POST') {
      const c = await requireClient(user, Number(b.client_id)); const target = clean(b.target, 10);
      if (!['owner', 'rep', 'client'].includes(target) || (user.role === 'client' && target !== 'owner' && target !== 'rep')) fail(400, 'Choose a permitted recipient.');
      if (target === user.role) fail(400, 'Choose someone other than yourself.');
      if (target === 'rep' && !c.rep_id) fail(400, 'This account has no salesperson yet. Assign one first.');
      const subject = clean(b.subject, 160), text = clean(b.body, 12000); if (!subject || !text) fail(400, 'Enter a subject and message.');
      const approval = b.approval === true ? 1 : 0; if (approval && user.role === 'client') fail(403, 'Only staff can request an approval.');
      const { id } = await one('INSERT INTO messages(client_id,sender_id,target,subject,body,approval) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', c.id, user.id, target, subject, text, approval);
      await event(c.id, approval ? 'approval_requested' : 'message_received', `${c.name}: ${approval ? 'approval requested' : 'new message'} - ${subject}`, 1, await messageAudience({ sender_id: user.id, target }));
      return json(200, { id });
    }
    if (path === '/api/message' && req.method === 'GET') {
      const m = await one('SELECT m.*,u.name sender_name,u.role sender_role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.id=$1', Number(url.searchParams.get('id')));
      if (!m || !(await visibleMessage(user, m))) fail(404, 'Message not found.');
      if (m.sender_id !== user.id && m.target === user.role) {
        const saved = await q('INSERT INTO message_views(message_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING message_id', m.id, user.id);
        if (saved.length) await event(m.client_id, 'message_opened', `Message viewed by its ${user.role === 'rep' ? 'salesperson' : user.role} recipient: ${m.subject}`, 0, await messageAudience(m));
      }
      return json(200, { message: m, can_decide: Boolean(m.approval && m.target === user.role && m.sender_id !== user.id && m.decision === 'pending') });
    }
    if (path === '/api/message/decision' && req.method === 'POST') {
      const m = await one('SELECT * FROM messages WHERE id=$1', Number(b.message_id));
      if (!m || !(await visibleMessage(user, m))) fail(404, 'Message not found.');
      if (!m.approval || m.target !== user.role || m.sender_id === user.id) fail(403, 'Only the intended recipient can decide.');
      if (!['approved', 'declined'].includes(b.decision)) fail(400, 'Choose approve or decline.');
      const changed = await q("UPDATE messages SET decision=$1 WHERE id=$2 AND decision='pending' RETURNING id", b.decision, m.id);
      if (!changed.length) fail(409, 'This request was already decided.');
      await event(m.client_id, 'approval_decision', `${m.subject}: ${b.decision}`, 1, await messageAudience(m)); return json(200, { ok: true });
    }
    if (path === '/api/forms' && req.method === 'GET') return json(200, { forms: FORMS.filter(f => user.role === 'owner' || f.group !== 'company') });
    if (path === '/api/intake' && req.method === 'POST') {
      const parsed = checked(() => validateSubmission(b, user.role === 'owner'));
      const client = parsed.form.group === 'company' ? null : Number(b.client_id);
      if (client) await requireClient(user, client);
      if (parsed.form.group !== 'company' && !client) fail(400, 'Choose an account.');
      if (user.role === 'rep') fail(403, 'The customer must submit their own intake.');
      const answers = JSON.stringify(parsed.answers);
      const previous = await one('SELECT * FROM intakes WHERE user_id=$1 AND nonce=$2', user.id, b.submission_key);
      if (previous) {
        if (previous.answers !== answers || previous.form_id !== parsed.form.id || previous.client_id !== client) fail(409, 'That reference was used for a different submission.');
        return json(200, { id: previous.id, duplicate: true });
      }
      const { id } = await one('INSERT INTO intakes(client_id,user_id,form_id,version,answers,nonce) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', client, user.id, parsed.form.id, parsed.form.version, answers, b.submission_key);
      const account = client ? (await one('SELECT name FROM clients WHERE id=$1', client)).name + ': ' : '';
      await event(client, 'intake_submitted', `${account}${parsed.form.title} sent in for review`, 1, client ? 'all' : 'owner'); return json(200, { id });
    }
    if (path === '/api/brain/policy') {
      if (user.role === 'client') fail(403, 'Sales access required.');
      if (req.method === 'GET') { const p = await one('SELECT policy FROM policies ORDER BY id DESC LIMIT 1'); return json(200, { policy: p ? JSON.parse(p.policy) : null }); }
      owner(user); const p = checked(() => policyInput(b.policy));
      await q('INSERT INTO policies(policy) VALUES($1)', JSON.stringify(p)); return json(200, { ok: true });
    }
    if (path === '/api/brain/plan' && req.method === 'POST') {
      if (user.role === 'client') fail(403, 'Sales access required.'); await requireClient(user, Number(b.client_id));
      const p = await one('SELECT policy FROM policies ORDER BY id DESC LIMIT 1');
      return json(200, checked(() => salesPlan(b, p ? JSON.parse(p.policy) : null)));
    }
    if (path === '/api/brain/research' && req.method === 'POST') {
      if (user.role === 'client') fail(403, 'Sales access required.'); await requireClient(user, Number(b.client_id));
      if (!process.env.OPENAI_API_KEY) fail(503, 'Call prep AI is not connected on the web version yet. Pitch plans still work.');
      try { return json(200, await researchBusiness(b)); } catch (e) { fail(e.status || 400, e.message); }
    }
    fail(404, 'Action not found.');
  } catch (e) {
    if (!e.status) console.error('[flowhq]', e.code || e.name, e.message);
    if (!res.headersSent) json(e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.' });
  }
}
