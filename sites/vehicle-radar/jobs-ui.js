// Shop portal: Jobs tab (estimates -> approval -> work order -> invoice -> payments/receipts).
window.JOBS = (() => {
  const css = document.createElement('style');
  css.textContent = `.job-ed input:not([type=checkbox]),.job-ed select,.job-ed textarea{width:100%;max-width:100%;box-sizing:border-box}
    .job-item{display:grid;grid-template-columns:70px 1fr 44px;gap:8px;margin-top:8px;align-items:center}
    .job-item [data-k=description]{grid-column:1/-1}
    @media(min-width:720px){.job-item{grid-template-columns:1fr 80px 130px 44px}.job-item [data-k=description]{grid-column:auto}}`;
  document.head.appendChild(css);
  const { esc, tel, when, toast } = VR;
  const LABEL = { draft: 'Draft estimate', sent: 'Estimate sent', approved: 'Approved', declined: 'Declined', scheduled: 'Scheduled', in_progress: 'In the bay', completed: 'Work done', invoiced: 'Invoiced', paid: 'Paid', canceled: 'Canceled' };
  const PILL = { draft: 'new', sent: 'contacted', approved: 'quoted', declined: 'lost', scheduled: 'quoted', in_progress: 'assigned', completed: 'assigned', invoiced: 'contacted', paid: 'booked', canceled: 'lost' };
  const EDITABLE = ['draft', 'sent', 'declined'];
  const PAYABLE = ['approved', 'scheduled', 'in_progress', 'completed', 'invoiced', 'paid'];
  const FILTERS = { active: (j) => !['paid', 'canceled', 'declined'].includes(j.status), estimates: (j) => ['draft', 'sent', 'declined'].includes(j.status), work: (j) => ['approved', 'scheduled', 'in_progress', 'completed'].includes(j.status), unpaid: (j) => j.status === 'invoiced', paid: (j) => j.status === 'paid', all: () => true };
  let S = { jobs: [], settings: {}, loaded: false, open: null, filter: 'active', token: '' };
  const money = (c) => `$${(Number(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const cents = (s) => { const n = Number(String(s ?? '').replace(/[$,\s]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
  const dollars = (c) => (Number(c || 0) / 100).toFixed(2);
  const pct = (bp) => (Number(bp || 0) / 100).toString();
  const local = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const docUrl = (j) => `${location.origin}/d/${j.token}`;
  const pill = (s) => `<span class="pill ${PILL[s] || 'new'}">${esc(LABEL[s] || s)}</span>`;

  async function api(method, payload) {
    const r = await fetch('/api/jobs', { method, headers: { 'Content-Type': 'application/json', 'x-portal-token': S.token }, body: payload ? JSON.stringify(payload) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong');
    return j;
  }
  async function load(token) {
    S.token = token;
    const d = await api('GET');
    S.jobs = d.jobs; S.settings = d.settings; S.loaded = true;
    return S;
  }
  function upsert(job) {
    const i = S.jobs.findIndex((x) => x.id === job.id);
    if (i >= 0) S.jobs[i] = job; else S.jobs.unshift(job);
  }
  const openCount = () => S.jobs.filter(FILTERS.active).length;

  function itemRow(it = {}, i = 0) {
    return `<div class="job-item">
      <input aria-label="Line ${i + 1} description" data-k="description" maxlength="200" value="${esc(it.description || '')}" placeholder="Service or part">
      <input aria-label="Quantity" data-k="qty" inputmode="decimal" value="${esc(it.qty ?? 1)}" placeholder="Qty">
      <input aria-label="Price each" data-k="price" inputmode="decimal" value="${it.unit_cents !== undefined ? dollars(it.unit_cents) : ''}" placeholder="$0.00">
      <button class="btn" type="button" data-job-act="del-item" aria-label="Remove line">✕</button></div>`;
  }

  function editor(j) {
    const edit = EDITABLE.includes(j.status);
    const t = j.totals;
    const dis = edit ? '' : 'disabled';
    const items = (j.items || []).length ? j.items : [{}];
    const pays = j.payments || [];
    return `<div class="panel job-ed" id="job-${j.id}" style="border-top:4px solid var(--pink)">
      <div class="row"><div><div class="name">#${j.number} · ${esc(j.customer_name)}</div><div class="meta">${esc(j.vehicle || '')}${j.title ? ' · ' + esc(j.title) : ''}</div></div>${pill(j.status)}</div>
      ${j.status === 'approved' || j.approved_at ? `<p class="meta">Approved by ${esc(j.approved_name)} on ${when(j.approved_at)}</p>` : ''}
      ${j.status === 'declined' ? `<p class="meta">Declined ${when(j.declined_at)}${j.decline_reason ? ': "' + esc(j.decline_reason) + '"' : ''}. Edit and resend if you want to revise it.</p>` : ''}
      <form data-job-form="${j.id}">
      <div class="grid2"><div><label class="f">Customer</label><input name="customer_name" maxlength="120" value="${esc(j.customer_name)}" ${dis} required></div>
        <div><label class="f">Vehicle</label><input name="vehicle" maxlength="160" value="${esc(j.vehicle || '')}" ${dis}></div>
        <div><label class="f">Phone</label><input name="customer_phone" maxlength="40" value="${esc(j.customer_phone || '')}" ${dis}></div>
        <div><label class="f">Email</label><input name="customer_email" type="email" maxlength="160" value="${esc(j.customer_email || '')}" ${dis}></div></div>
      <label class="f">Job title</label><input name="title" maxlength="160" value="${esc(j.title || '')}" placeholder="Full front PPF + ceramic" ${dis}>
      <label class="f">Line items <span class="meta">(description · qty · price each)</span></label>
      <fieldset ${dis} style="border:0;padding:0;margin:0"><div data-items>${items.map(itemRow).join('')}</div>
      ${edit ? '<button class="btn" type="button" data-job-act="add-item" style="margin-top:8px">+ Add line</button>' : ''}</fieldset>
      <div class="grid2"><div><label class="f">Sales tax %</label><input name="tax" inputmode="decimal" value="${pct(j.tax_bp)}" ${dis}></div>
        <div><label class="f">Deposit to book ($)</label><input name="deposit" inputmode="decimal" value="${dollars(j.deposit_cents)}" ${dis}></div></div>
      <label class="f">Note to customer (shows on the estimate)</label><textarea name="customer_notes" maxlength="2000" ${dis}>${esc(j.customer_notes || '')}</textarea>
      <div class="stats" style="margin-top:12px"><div class="stat"><div class="v">${money(t.total)}</div><div class="l">Total (tax ${money(t.tax)})</div></div>
        <div class="stat"><div class="v">${money(t.paid)}</div><div class="l">Paid</div></div>
        <div class="stat"><div class="v">${money(t.balance)}</div><div class="l">Balance</div></div>
        <div class="stat"><div class="v">${money(t.deposit_due)}</div><div class="l">Deposit due</div></div></div>
      ${edit ? `<div class="actions"><button class="btn gold" type="submit">Save estimate</button>${j.status !== 'declined' ? `<button class="btn pink" type="button" data-job-act="send">${j.status === 'sent' ? 'Save &amp; keep sent' : 'Save &amp; send to customer'}</button>` : ''}</div>` : ''}
      </form>
      ${j.status !== 'draft' && j.status !== 'canceled' ? `<div class="panel" style="margin-top:12px"><b>Customer link</b><p class="meta">The customer opens this to approve the estimate, see the invoice, pay and get receipts. Nothing is sent automatically.</p>
        <div class="actions"><button class="btn" type="button" data-job-act="copy">Copy link</button>${j.customer_phone ? `<a class="btn" href="sms:${tel(j.customer_phone)}?&body=${encodeURIComponent(`${j.customer_name.split(' ')[0]}, here is your estimate #${j.number}: ${docUrl(j)}`)}">Text it</a>` : ''}${j.customer_email ? `<a class="btn" href="mailto:${esc(j.customer_email)}?subject=${encodeURIComponent('Your estimate #' + j.number)}&body=${encodeURIComponent(docUrl(j))}">Email it</a>` : ''}<a class="btn" href="/d/${esc(j.token)}" target="_blank" rel="noreferrer">Preview ↗</a></div></div>` : ''}
      ${['approved', 'scheduled', 'in_progress'].includes(j.status) ? `<div class="panel" style="margin-top:12px"><b>Work order</b>
        <div class="grid2"><div><label class="f">Drop-off</label><input type="datetime-local" data-sched="start" value="${local(j.scheduled_at)}"></div><div><label class="f">Ready by</label><input type="datetime-local" data-sched="end" value="${local(j.scheduled_end)}"></div></div>
        <div class="actions"><button class="btn gold" type="button" data-job-act="schedule">${j.scheduled_at ? 'Update schedule' : 'Schedule'}</button>
        ${j.status !== 'in_progress' ? '<button class="btn" type="button" data-job-act="start">Car is in the bay</button>' : ''}<button class="btn" type="button" data-job-act="complete">Mark work done</button></div></div>` : ''}
      ${['approved', 'scheduled', 'in_progress', 'completed'].includes(j.status) ? `<div class="actions"><button class="btn pink" type="button" data-job-act="invoice">Send final invoice</button></div>` : ''}
      ${PAYABLE.includes(j.status) ? `<div class="panel" style="margin-top:12px"><b>Record a payment</b><p class="meta">Use this after you collect money through your own card processor, cash, check or Zelle. It issues the customer a receipt.</p>
        <div class="grid2"><div><label class="f">Type</label><select data-pay="kind"><option value="${t.deposit_due > 0 ? 'deposit' : 'payment'}">${t.deposit_due > 0 ? 'Deposit' : 'Payment'}</option><option value="${t.deposit_due > 0 ? 'payment' : 'deposit'}">${t.deposit_due > 0 ? 'Payment' : 'Deposit'}</option><option value="refund">Refund</option></select></div>
          <div><label class="f">Amount ($)</label><input data-pay="amount" inputmode="decimal" value="${dollars(t.deposit_due > 0 ? t.deposit_due : Math.max(0, t.balance))}"></div>
          <div><label class="f">Method</label><select data-pay="method"><option value="card">Card</option><option value="cash">Cash</option><option value="check">Check</option><option value="zelle">Zelle</option><option value="financing">Financing</option><option value="other">Other</option></select></div>
          <div><label class="f">Reference (optional)</label><input data-pay="reference" maxlength="120" placeholder="Last 4, check #, approval code"></div></div>
        <div class="actions"><button class="btn gold" type="button" data-job-act="pay">Record &amp; issue receipt</button></div></div>` : ''}
      ${pays.length ? `<div class="panel" style="margin-top:12px"><b>Payments &amp; receipts</b>${pays.map((p) => `<div class="row" style="margin-top:6px"><div class="meta">${when(p.received_at)} · ${esc(p.kind)} · ${esc(p.method)}${p.reference ? ' · ' + esc(p.reference) : ''}</div><div><b>${p.kind === 'refund' ? '−' : ''}${money(p.amount_cents)}</b> <a href="/d/${esc(j.token)}?receipt=${encodeURIComponent(p.receipt_number)}" target="_blank" rel="noreferrer">${esc(p.receipt_number)}</a></div></div>`).join('')}</div>` : ''}
      <label class="f">Internal notes (customer never sees these)</label><textarea data-notes maxlength="2000">${esc(j.notes || '')}</textarea>
      <div class="actions"><button class="btn" type="button" data-job-act="notes">Save notes</button>${!['paid', 'canceled'].includes(j.status) && !t.paid ? '<button class="btn" type="button" data-job-act="cancel">Cancel job</button>' : ''}<button class="btn" type="button" data-job-act="close">Close</button></div>
    </div>`;
  }

  function listRow(j) {
    return `<button type="button" class="panel" data-job-open="${j.id}" style="display:block;width:100%;text-align:left;cursor:pointer">
      <div class="row"><div><div class="name">#${j.number} · ${esc(j.customer_name)}</div><div class="meta">${esc(j.vehicle || '')}${j.title ? ' · ' + esc(j.title) : ''}${j.scheduled_at ? ' · Drop-off ' + when(j.scheduled_at) : ''}</div>
      <div class="meta">${money(j.totals.total)} total · ${money(j.totals.balance)} due</div></div>${pill(j.status)}</div></button>`;
  }

  function render() {
    if (!S.loaded) return '<div class="empty">Loading jobs…</div>';
    const open = S.jobs.find((j) => j.id === S.open);
    const list = S.jobs.filter(FILTERS[S.filter]);
    const chips = Object.keys(FILTERS).map((f) => `<button class="chip ${S.filter === f ? 'on' : ''}" type="button" data-job-filter="${f}">${f[0].toUpperCase() + f.slice(1)} (${S.jobs.filter(FILTERS[f]).length})</button>`).join('');
    return `<div class="hexled"></div><h2 class="sec">Jobs</h2><p class="sub">Build an estimate, send the customer link, and the customer approves it. Then schedule the work, invoice, record payments and issue receipts.</p>
      <div class="actions"><button class="btn gold" type="button" data-job-act="new">+ New estimate</button><button class="btn" type="button" data-job-act="settings-toggle">Payment settings</button></div>
      <div id="job-settings" hidden class="panel" style="margin-top:12px"><b>Payment settings</b><p class="meta">Paste the checkout or payment link from <b>your own</b> card processor account (Square, Stripe, Clover, PayPal and so on). Customers see a Pay button that opens it when a deposit or balance is due. Money goes straight to your account. This app never sees card numbers.</p>
        <label class="f">Your payment link (https://…)</label><input id="set-link" maxlength="500" value="${esc(S.settings.payment_link || '')}" placeholder="https://square.link/u/…">
        <label class="f">Default sales tax % for new estimates</label><input id="set-tax" inputmode="decimal" value="${pct(S.settings.default_tax_bp)}">
        <div class="actions"><button class="btn gold" type="button" data-job-act="settings-save">Save settings</button></div></div>
      ${open ? editor(open) : ''}
      <div class="filters" style="margin-top:12px">${chips}</div>
      ${list.length ? list.map(listRow).join('') : '<div class="empty">No jobs here yet. Use "Create estimate" on a website inquiry, or start a new one.</div>'}`;
  }

  function readForm(id) {
    const f = document.querySelector(`[data-job-form="${id}"]`);
    const items = [...f.querySelectorAll('.job-item')].map((row) => ({
      description: row.querySelector('[data-k=description]').value.trim(),
      qty: Number(row.querySelector('[data-k=qty]').value || 1),
      unit_cents: cents(row.querySelector('[data-k=price]').value),
    })).filter((it) => it.description || (Number.isFinite(it.unit_cents) && it.unit_cents > 0));
    return {
      action: 'update', id, items,
      customer_name: f.customer_name.value, vehicle: f.vehicle.value, customer_phone: f.customer_phone.value,
      customer_email: f.customer_email.value, title: f.title.value, customer_notes: f.customer_notes.value,
      tax_bp: Math.round(Number(f.tax.value || 0) * 100), deposit_cents: cents(f.deposit.value || 0),
      notes: document.querySelector(`#job-${id} [data-notes]`).value,
    };
  }

  async function act(name, el, rerender) {
    const j = S.jobs.find((x) => x.id === S.open);
    const run = async (payload, msg) => { el.disabled = true; try { const r = await api('POST', payload); if (r.job) upsert(r.job); if (msg) toast(msg); rerender(); return r; } catch (e) { toast(e.message); el.disabled = false; return null; } };
    switch (name) {
      case 'new': { const r = await run({ action: 'create', customer_name: 'New customer' }); if (r) { S.open = r.job.id; rerender(); } return; }
      case 'settings-toggle': document.getElementById('job-settings').hidden ^= true; return;
      case 'settings-save': {
        el.disabled = true;
        try { const r = await api('POST', { action: 'settings', payment_link: document.getElementById('set-link').value, default_tax_bp: Math.round(Number(document.getElementById('set-tax').value || 0) * 100) }); S.settings = r.settings; toast('Settings saved'); } catch (e) { toast(e.message); }
        el.disabled = false; return;
      }
      case 'add-item': el.closest('form').querySelector('[data-items]').insertAdjacentHTML('beforeend', itemRow({}, el.closest('form').querySelectorAll('.job-item').length)); return;
      case 'del-item': { const rows = el.closest('[data-items]').querySelectorAll('.job-item'); if (rows.length > 1) el.closest('.job-item').remove(); else el.closest('.job-item').querySelectorAll('input').forEach((i) => { i.value = i.dataset.k === 'qty' ? '1' : ''; }); return; }
      case 'close': S.open = null; rerender(); return;
      case 'copy': try { await navigator.clipboard.writeText(docUrl(j)); toast('Link copied'); } catch { prompt('Copy this link', docUrl(j)); } return;
      case 'send': { const saved = await run(readForm(j.id)); if (saved) await run({ action: 'send', id: j.id }, 'Estimate is ready. Copy, text or email the link.'); return; }
      case 'notes': await run({ action: 'notes', id: j.id, notes: document.querySelector(`#job-${j.id} [data-notes]`).value }, 'Notes saved'); return;
      case 'schedule': {
        const s = document.querySelector(`#job-${j.id} [data-sched=start]`).value, e = document.querySelector(`#job-${j.id} [data-sched=end]`).value;
        await run({ action: 'schedule', id: j.id, scheduled_at: s ? new Date(s).toISOString() : null, scheduled_end: e ? new Date(e).toISOString() : null }, 'Scheduled'); return;
      }
      case 'start': case 'complete': case 'invoice': await run({ action: name, id: j.id }, { start: 'In the bay', complete: 'Marked done', invoice: 'Invoice ready. Share the customer link.' }[name]); return;
      case 'cancel': if (confirm(`Cancel job #${j.number}? The customer link will show it as canceled.`)) await run({ action: 'cancel', id: j.id }, 'Job canceled'); return;
      case 'pay': {
        const q = (k) => document.querySelector(`#job-${j.id} [data-pay=${k}]`).value;
        const r = await run({ action: 'record_payment', id: j.id, kind: q('kind'), method: q('method'), amount_cents: cents(q('amount')), reference: q('reference') });
        if (r) toast(`Recorded. Receipt ${r.receipt_number}`); return;
      }
      default:
    }
  }

  async function createFromLead(leadId) {
    const r = await api('POST', { action: 'create', lead_id: Number(leadId) });
    upsert(r.job); S.open = r.job.id;
    return r.job;
  }

  function bind(root, rerender) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-job-act],[data-job-open],[data-job-filter]');
      if (!b || !root.contains(b)) return;
      if (b.dataset.jobOpen) { S.open = Number(b.dataset.jobOpen); rerender(); document.getElementById(`job-${S.open}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (b.dataset.jobFilter) { S.filter = b.dataset.jobFilter; rerender(); return; }
      act(b.dataset.jobAct, b, rerender);
    });
    root.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-job-form]');
      if (!f) return;
      e.preventDefault();
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try { const r = await api('POST', readForm(Number(f.dataset.jobForm))); upsert(r.job); toast('Estimate saved'); rerender(); } catch (err) { toast(err.message); btn.disabled = false; }
    });
  }

  return { load, render, bind, createFromLead, openCount, state: S, setOpen: (id) => { S.open = id; } };
})();
