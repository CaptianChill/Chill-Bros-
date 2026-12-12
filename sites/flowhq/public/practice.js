// FlowBuilt practice mode. Owner-only sandbox that runs entirely in this browser tab.
// While it is on, app.js routes every API call here and NOTHING reaches the server,
// so live accounts, messages and approvals cannot change. Data lives in memory only.
(function () {
  const STAGES = ['prospect', 'intake', 'review', 'approved', 'onboarding', 'launch_ready'];
  const iso = (minsAgo = 0) => new Date(Date.now() - minsAgo * 60000).toISOString().slice(0, 19) + 'Z';
  const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
  let db, me;

  function seed(realUser) {
    me = { ...realUser, role: 'owner' };
    const rep = { id: 9100, name: 'Sam Sample (practice rep)', email: 'sam@example.test', active: 1 };
    const client = 9200;
    db = {
      seq: 1000,
      reps: [rep],
      clients: [
        { id: 9001, name: 'Sample Shop Co.', status: 'intake', rep_id: rep.id, updated_at: iso(60) },
        { id: 9002, name: 'Demo Detailing LLC', status: 'review', rep_id: rep.id, updated_at: iso(300) },
        { id: 9003, name: 'Practice Plumbing', status: 'prospect', rep_id: null, updated_at: iso(900) },
      ],
      intakes: [
        { id: 1, client_id: 9001, form_id: 'customer-intake', version: 1, created_at: iso(45),
          answers: { business_name: 'Sample Shop Co.', contact_name: 'Pat Example', goals: 'More booked jobs, online quotes', notes: 'Wants to launch before the holidays' } },
        { id: 2, client_id: 9002, form_id: 'customer-intake', version: 1, created_at: iso(280),
          answers: { business_name: 'Demo Detailing LLC', contact_name: 'Jordan Test', goals: 'Booking page and reviews' } },
      ],
      messages: [
        { id: 1, client_id: 9001, sender_id: rep.id, sender_name: rep.name, target: 'owner', subject: 'Sample Shop wants the Launch package', body: 'They filled in the intake. Can I quote them the Launch package?', approval: 1, decision: 'pending', created_at: iso(30) },
        { id: 2, client_id: 9002, sender_id: rep.id, sender_name: rep.name, target: 'owner', subject: 'OK to send Demo Detailing the proposal?', body: 'Proposal is ready. Please approve so the account can move to Approved.', approval: 1, decision: 'pending', created_at: iso(200) },
        { id: 3, client_id: 9001, sender_id: client, sender_name: 'Pat Example (sample client)', target: 'owner', subject: 'Question about start date', body: 'Hi, can we start the week after next? — Pat (sample client)', approval: 0, decision: 'none', created_at: iso(20) },
      ],
      events: [],
      seen: 0,
    };
    ev(9003, 'client_created', 'New account: Practice Plumbing');
    ev(9002, 'intake_submitted', 'Customer intake submitted for review', 1);
    ev(9002, 'approval_requested', 'Demo Detailing LLC: approval requested - OK to send Demo Detailing the proposal?', 1);
    ev(9001, 'intake_submitted', 'Customer intake submitted for review', 1);
    ev(9001, 'message_received', 'Sample Shop Co.: new message - Question about start date', 1);
    ev(9001, 'approval_requested', 'Sample Shop Co.: approval requested - Sample Shop wants the Launch package', 1);
  }
  function ev(client_id, kind, subject, attention = 0) {
    db.events.unshift({ id: ++db.seq, client_id, kind, subject, attention, created_at: iso() });
  }
  const getClient = id => db.clients.find(c => c.id === Number(id)) || fail(404, 'Account not found.');

  async function handle(path, body, realApi) {
    const [p, qs] = path.split('?'); const params = new URLSearchParams(qs || ''); const b = body || {};
    // Read-only lookups that are safe to fetch from the server.
    if (p === '/api/forms' || (p === '/api/brain/policy' && body === undefined)) return realApi(path);
    if (p === '/api/auth/logout') return realApi(path, body);
    if (p === '/api/dashboard') {
      const notification_count = db.events.filter(e => e.attention && e.id > db.seen).length;
      return { user: me, clients: db.clients.slice(), events: db.events.slice(0, 50), reps: db.reps.slice(), client_users: [], preferences: { seen_event: db.seen, notify_open: 0 }, notification_count, practice: true };
    }
    if (p === '/api/preferences') { if (b.mark_seen) db.seen = db.seq; return { ok: true }; }
    if (p === '/api/clients') {
      const name = String(b.name || '').trim(); if (!name) fail(400, 'Enter the business name.');
      const id = ++db.seq; db.clients.unshift({ id, name, status: 'prospect', rep_id: b.rep_id || null, updated_at: iso() });
      ev(id, 'client_created', `New account: ${name}`); return { id };
    }
    if (p === '/api/client/update') {
      const c = getClient(b.client_id); const name = String(b.name || '').trim() || c.name;
      if (name !== c.name) ev(c.id, 'client_updated', `${c.name} renamed to ${name}`);
      c.name = name; c.rep_id = b.rep_id || null; return { ok: true };
    }
    if (p === '/api/client' && body === undefined) {
      const c = getClient(params.get('id'));
      return { client: c, messages: db.messages.filter(m => m.client_id === c.id).sort((a, z) => z.id - a.id), intakes: db.intakes.filter(i => i.client_id === c.id).sort((a, z) => z.id - a.id) };
    }
    if (p === '/api/client/status') {
      const c = getClient(b.client_id);
      if (!STAGES.includes(b.status) && b.status !== 'cancelled') fail(400, 'Choose a valid stage.');
      if (b.status !== 'cancelled' && STAGES.indexOf(b.status) !== STAGES.indexOf(c.status) + 1) fail(409, 'Move one stage at a time after its checks pass.');
      if (!String(b.evidence || '').trim()) fail(400, 'Record the evidence supporting this stage change.');
      if (b.status === 'review' && !db.intakes.some(i => i.client_id === c.id)) fail(409, 'A customer intake must be submitted before review.');
      if (b.status === 'approved' && !db.messages.some(m => m.client_id === c.id && m.approval && m.decision === 'approved')) fail(409, 'A recipient approval is required.');
      c.status = b.status; c.updated_at = iso();
      ev(c.id, 'stage_changed', `${c.name}: ${b.status}. ${String(b.evidence).trim()}`); return { ok: true };
    }
    if (p === '/api/messages') {
      const c = getClient(b.client_id);
      const subject = String(b.subject || '').trim(), text = String(b.body || '').trim(); if (!subject || !text) fail(400, 'Enter a subject and message.');
      const id = ++db.seq;
      db.messages.push({ id, client_id: c.id, sender_id: me.id, sender_name: me.name, target: b.target, subject, body: text, approval: b.approval ? 1 : 0, decision: b.approval ? 'pending' : 'none', created_at: iso() });
      ev(c.id, b.approval ? 'approval_requested' : 'message_received', `${c.name}: ${b.approval ? 'approval requested' : 'new message'} - ${subject}`, 1);
      // Simulate the other side so the owner can see the full approval loop.
      if (b.approval && b.target !== 'owner') setTimeout(() => {
        const m = db.messages.find(x => x.id === id);
        if (m && m.decision === 'pending') { m.decision = 'approved'; ev(c.id, 'approval_decision', `${subject}: approved (practice auto-reply)`, 1); }
      }, 4000);
      return { id };
    }
    if (p === '/api/message' && body === undefined) {
      const m = db.messages.find(x => x.id === Number(params.get('id'))) || fail(404, 'Message not found.');
      return { message: m, can_decide: Boolean(m.approval && m.target === 'owner' && m.sender_id !== me.id && m.decision === 'pending') };
    }
    if (p === '/api/message/decision') {
      const m = db.messages.find(x => x.id === Number(b.message_id)) || fail(404, 'Message not found.');
      if (!m.approval || m.target !== 'owner' || m.sender_id === me.id) fail(403, 'Only the intended recipient can decide.');
      if (m.decision !== 'pending') fail(409, 'This request was already decided.');
      m.decision = b.decision; ev(m.client_id, 'approval_decision', `${m.subject}: ${b.decision}`, 1); return { ok: true };
    }
    if (p === '/api/intake') {
      const c = getClient(b.client_id);
      db.intakes.push({ id: ++db.seq, client_id: c.id, form_id: b.form_id, version: b.version, answers: b.answers || {}, created_at: iso() });
      ev(c.id, 'intake_submitted', 'Form submitted for review', 1); return { id: db.seq };
    }
    if (p === '/api/invites') return { invitation: 'https://example.test/#invite=PRACTICE-ONLY-NOT-A-REAL-LINK', expires_in_hours: 48, delivery: 'Practice mode: this is a fake link. No real invite was made.' };
    if (p === '/api/users/disable') { const r = db.reps.find(x => x.id === Number(b.user_id)); if (r) r.active = 0; return { ok: true }; }
    if (p === '/api/brain/policy') fail(403, 'Practice mode: the approved list can only be changed with practice mode off.');
    if (p === '/api/brain/plan' || p === '/api/brain/research') fail(403, 'Practice mode: FlowBrain is off here. Use it on a real account.');
    fail(404, 'Practice mode: this action is not available.');
  }

  window.Practice = { seed, handle, reset: () => seed(me) };
})();
