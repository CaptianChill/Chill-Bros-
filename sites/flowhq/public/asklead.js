// "Ask Claude" on the Lead Hub (owner only). Uses h, api, action, toast, when, loadLeads, leadUI from app.js and leads.js.
const askUI = { text: '', data: null, busy: false, timer: null, open: null };
const ASK_EXAMPLES = ['10 HVAC service and install leads, commercial and residential, in Marble Falls, Lake LBJ and San Antonio. Existing units only, no new construction.', '10 plumbing repair leads in San Antonio from recent inspections.', '8 commercial refrigeration leads in San Antonio, restaurants and markets.'];
function askPanel() {
  const root = h('section', { id: 'ask-root', class: 'card ask-claude', 'aria-labelledby': 'ask-title' });
  drawAsk(root); loadAsk().catch(() => {});
  return root;
}
async function loadAsk() {
  askUI.data = await api('/api/leads/ask');
  const running = askUI.data.requests.some(r => r.status === 'running');
  clearTimeout(askUI.timer); if (running && document.getElementById('ask-root')) askUI.timer = setTimeout(() => loadAsk().catch(() => {}), 5000);
  const root = document.getElementById('ask-root'); if (root) drawAsk(root);
}
async function runAsk() {
  const prompt = askUI.text.trim(); if (!prompt || askUI.busy) return;
  askUI.busy = true; drawAsk(document.getElementById('ask-root'));
  try {
    const r = await api('/api/leads/ask', { prompt });
    if (r.status === 'done') { askUI.text = ''; askUI.open = r.id; toast(`${r.leads.length} leads ready.`); } else toast(r.error || 'That search did not finish.', true);
  } catch (e) { toast(e.message, true); }
  askUI.busy = false; await loadAsk().catch(() => {});
  const root = document.getElementById('ask-root'); if (root) drawAsk(root);
}
function askCard(l, i) {
  return h('li', { class: 'ask-lead' }, h('div', { class: 'ask-top' }, h('b', { text: `${i + 1}. ${l.name}` }), h('span', { class: 'muted', text: `${l.type} · ${l.area}` })),
    h('p', { class: 'ask-kind', text: l.kind_of_lead }), h('p', {}, h('a', { href: 'tel:' + l.phone.replace(/\D/g, ''), text: l.phone }), l.contact ? ' · ' + l.contact : ''),
    h('p', { text: l.why }), h('p', {}, h('b', { text: 'Say: ' }), l.opening_line),
    h('p', { class: 'muted' }, 'Source: ', h('a', { href: l.source_url, target: '_blank', rel: 'noopener noreferrer', text: l.source || 'Open source' })));
}
function askPack(r) {
  if (r.status === 'running') return null;
  const d = h('details', { class: 'ask-pack', open: askUI.open === r.id, ontoggle: e => { if (e.target.open) askUI.open = r.id; else if (askUI.open === r.id) askUI.open = null; } },
    h('summary', {}, h('b', { text: r.status === 'done' ? `${r.title} (${r.leads.length})` : 'Did not finish' }), h('span', { class: 'muted', text: ' · ' + when(r.created_at) })), h('p', { class: 'muted', text: 'You asked: ' + r.prompt }));
  if (r.status !== 'done') { d.append(h('p', { text: r.error })); return d; }
  d.append(h('div', { class: 'row' }, h('a', { class: 'button small', href: '/api/leads/ask/pack?id=' + r.id, target: '_blank', rel: 'noopener', text: 'Open branded pack (PDF)' }),
    r.saved_at ? h('span', { class: 'muted', text: 'In your Lead Hub' }) : h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { const s = await api('/api/leads/ask/save', { id: r.id }); toast(`${s.added} added to the Lead Hub${s.skipped ? `, ${s.skipped} already there` : ''}.`); await loadAsk(); await loadLeads(); }) }, 'Add to Lead Hub')),
    r.note ? h('p', { text: r.note }) : '', h('ol', { class: 'ask-leads' }, r.leads.map(askCard)));
  return d;
}
function drawAsk(root) {
  if (!root) return;
  const d = askUI.data, working = askUI.busy || d?.requests.some(r => r.status === 'running');
  const focused = document.activeElement?.id === 'ask-text', caret = focused ? document.activeElement.selectionStart : 0;
  const text = h('textarea', { id: 'ask-text', rows: 3, maxlength: 2000, placeholder: 'Tell Claude the trade, area, how many, and what kind of work…', oninput: e => { askUI.text = e.target.value; } }); text.value = askUI.text;
  const off = d && !d.connected;
  root.replaceChildren(...[h('h2', { id: 'ask-title', text: 'Ask Claude' }), h('p', { class: 'muted', text: 'Type what your client needs. Claude searches the web and your Lead Hub, then hands back lead cards and a branded PDF pack. It never contacts anyone.' }),
    h('p', {}, h('a', { class: 'button small', href: 'https://flowbuilt-calldesk.vercel.app/?workspace=leads', target: '_blank', rel: 'noopener', text: 'Open Ask Claude in the Call Desk' })),
    off ? null : h('form', { class: 'ask-form', onsubmit: e => { e.preventDefault(); runAsk(); } }, h('label', { for: 'ask-text', text: 'What leads do you need?' }), text,
      h('div', { class: 'ask-examples' }, ASK_EXAMPLES.map((x, i) => h('button', { type: 'button', class: 'ghost small', onclick: () => { askUI.text = x; drawAsk(root); document.getElementById('ask-text').focus(); } }, ['HVAC service + installs', 'Plumbing repairs', 'Refrigeration'][i]))),
      h('button', { type: 'submit', disabled: Boolean(working || off) }, working ? 'Claude is searching…' : 'Find leads')),
    working ? h('p', { role: 'status', text: 'Working on it. This can take up to 5 minutes. Results save here, so you can keep using the app.' }) : null,
    d?.requests.length ? h('div', { class: 'ask-history' }, h('h3', { text: 'Your lead packs' }), d.requests.map(askPack)) : null].filter(Boolean));
  if (focused) { const t = document.getElementById('ask-text'); t?.focus(); t?.setSelectionRange(caret, caret); }
}
