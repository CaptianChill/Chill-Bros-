// FlowHQ Lead finder (owner only). Uses h, api, action, toast, field, state, refresh, render, ownerGo from app.js.
const LANE_NAMES = { all: 'All lanes', no_site: 'Website check', leads: 'Lead-generation fit', hot: 'Recent signal', research:'Needs discovery' };
const LANE_HINT = { no_site: 'Check the actual website before making a website offer.', leads: 'Potential lead offer; confirm their need first.', hot: 'Review the dated source and verify current demand.',research:'No buying intent has been established yet.' };
const NEED_NAMES = { website: 'New customers (website)', leads: 'More jobs (Fix List leads)', both: 'Both' };
const LEAD_STAGE_NAMES = { new: 'To call', contacted: 'Contacted', interested: 'Interested', closed: 'Closed', lost: 'Lost', archived:'Archived' };
const JOB_STAGE_NAMES = { available: 'Available', assigned: 'Assigned', sent: 'Sent', won: 'Won', dead: 'Dead' };
const SOURCE_NAMES = { official_procurement:'Official procurement',revenue_radar: 'Revenue Radar', new_construction: 'New construction', trade_lists: 'Trade contact lists', vehicle_radar: 'Vehicle Radar', leadbiz_buyers: 'Fix List buyer list', tx_licenses: 'TX license list', places_research: 'Business research', manual: 'Added by hand' };
const HUB = { prospect: 'Business prospects', job: 'Work opportunities', customers: 'Closed sales' };
const CATEGORIES = ['HVAC', 'Refrigeration', 'Cooking equipment', 'Auto', 'Other trades'];
const leadUI = { view: 'verified', category: '', section: 'prospect', data: null, lane: 'all', stage: 'new', source: '', q: '', id: null, lead: null, dirty: false, plan: null, timer: null, version: '', more: [] };
const usd = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const stageNames = () => leadUI.section === 'job' ? JOB_STAGE_NAMES : LEAD_STAGE_NAMES;

function leadsPanel() {
  const root = h('div', { id: 'leads-root', class: 'leads' });
  if (state.practice) { root.append(h('section', { class: 'card' }, h('h2', { text: 'The Lead Hub uses live data.' }), h('p', { class: 'muted', text: 'Exit practice mode to work your leads.' }))); return root; }
  if (leadUI.data) drawLeads(root); else root.append(h('p', { class: 'muted', text: 'Loading the hub…' }));
  loadLeads().catch(e => { if (e.status === 401) return showLogin(); toast(e.message, true); });
  startLeadPolling();
  return root;
}
async function loadLeads(offset = 0) {
  const p = new URLSearchParams({ kind: leadUI.section === 'job' ? 'job' : 'prospect', offset });
  if (leadUI.section !== 'customers') { if (leadUI.section === 'prospect' && leadUI.lane !== 'all') p.set('lane', leadUI.lane); p.set('stage', leadUI.stage); if (leadUI.source) p.set('source', leadUI.source); if (leadUI.category) p.set('category', leadUI.category); p.set('view',leadUI.view); if (leadUI.q) p.set('q', leadUI.q); }
  else { p.set('stage', 'closed'); p.set('view', 'all'); }
  if (leadUI.id) p.set('id', leadUI.id);
  const d = await api('/api/leads?' + p);
  if (offset) { leadUI.data.rows.push(...d.rows); leadUI.data.offset = d.offset; } else leadUI.data = d;
  leadUI.lead = d.lead; leadUI.version = d.version;
  const root = $('leads-root'); if (root) drawLeads(root, leadUI.dirty);
}
// Checks a tiny version stamp every 20 seconds and reloads only when something changed.
function startLeadPolling() {
  clearInterval(leadUI.timer);
  leadUI.timer = setInterval(async () => {
    if (state.view !== 'leads' || !$('leads-root')) return clearInterval(leadUI.timer);
    if (document.hidden) return;
    try { const { v } = await api('/api/leads/version'); if (v !== leadUI.version) await loadLeads(); } catch {}
  }, 20000);
}
const go = patch => { Object.assign(leadUI, { id: null, lead: null, dirty: false, plan: null }, patch); loadLeads().catch(e => toast(e.message, true)); };

function drawLeads(root, keepDetail = false) {
  const d = leadUI.data, { counts, totals, plans, commission } = d;
  const sum = f => counts.filter(f).reduce((a, c) => a + c.n, 0);
  const cut = Math.round(totals.upfront * commission.setup) + Math.round(totals.mrr * commission.monthly);
  const stat = (n, label) => h('div', { class: 'lead-stat' }, h('b', { text: n }), h('span', { text: label }));
  const stats = h('section', { class: 'lead-stats', 'aria-label': 'Hub totals' },
    stat(String(sum(c => c.kind === 'prospect' && !['closed', 'lost', 'archived'].includes(c.stage))), 'Open prospects'),
    stat(String(sum(c => c.kind === 'job' && c.stage === 'available')), 'Job leads available'),
    stat(String(totals.customers), 'Customers'),
    stat(usd(totals.mrr), 'Monthly recurring'),
    stat(usd(totals.upfront), 'Setup & one-time'),
    stat(usd(cut), 'Rep cut (first month)'),
    ...plans.filter(p => p.founding).map(p => stat(`${p.spots_left}/${p.founding}`, p.name.split(' · ')[0] + ' founding left')));
  const sections = h('div', { class: 'hub-sections', role: 'group', 'aria-label': 'Hub section' }, Object.entries(HUB).map(([k, t]) =>
    h('button', { type: 'button', class: 'hub-section', 'aria-pressed': String(leadUI.section === k), onclick: () => go({ section: k, stage: k === 'job' ? 'available' : 'new', lane: 'all', source: '', category: '', q: '' }) },
      t, h('span', { text: String(k === 'customers' ? totals.customers : sum(c => c.kind === k && (leadUI.view === 'all' || (leadUI.view === 'verified' ? c.researched : c.posted)))) }))));
  const b = d.bot ? JSON.parse(d.bot.detail) : null;
  const solid = sum(c => c.posted), total = sum(() => true);
  const botBar = h('section', { class: 'bot-bar', 'aria-label': 'Lead bot' },
    h('span', { class: 'bot-dot', 'aria-hidden': 'true' }),
    h('span', {}, h('b', { text: 'Lead bot' }), ` checks ${total.toLocaleString()} records. ${sum(c=>c.researched)} source-checked opportunities; ${solid} close-ready. Public requests and project prospects are labeled separately.${d.bot ? ' Last run ' + when(d.bot.created_at) + '.' : ''}`),
    h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { const r = await api('/api/hub/grade', {}); await loadLeads(); toast(`Lead bot ran. ${r.changed} leads re-graded.`); }) }, 'Run bot now'));
  const guide = h('section', { class: 'hub-guide', 'aria-label': 'Your next steps' },
    h('div', {}, h('p', { class: 'eyebrow', text: 'YOUR LEAD WORKFLOW' }), h('h2', { text: 'One step at a time.' })),
    h('ol', {},
      h('li', {}, h('b', { text: '1. Find your customer' }), h('span', { text: 'Start with Business prospects: owners who may benefit from a website, booking or more leads. Work opportunities is the separate contractor-job list.' })),
      h('li', {}, h('b', { text: '2. Review' }), h('span', { text: 'Open a verified opportunity. Read its evidence, next action and remaining questions.' })),
      h('li', {}, h('b', { text: '3. Work' }), h('span', { text: 'Open a lead, record the outcome, then update its status or assignment.' }))));
  const tools = h('details', { class: 'hub-tools' }, h('summary', { text: 'Backend & bot controls' }),
    h('p', { class: 'muted', text: 'Imported leads stay in the backend. The grader selects the posted list; it does not contact anyone or verify demand on its own.' }), botBar);
  const reporting = h('details', { class: 'hub-tools' }, h('summary', { text: 'Totals & sales summary' }), stats);
  if (leadUI.section === 'customers') { root.replaceChildren(guide, sections, customersView(d), tools, reporting); return; }

  const kind = leadUI.section, mine = counts.filter(c => c.kind === kind && (leadUI.view === 'all' || (leadUI.view==='verified'?c.researched:c.posted)));
  const viewBar = h('div', { class: 'view-bar', role: 'group', 'aria-label': 'Which leads' },
    [['verified','Verified opportunities'],['posted', 'Close-ready · complete'], ['all', 'Backend · everything']].map(([k, t]) => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(leadUI.view === k), onclick: () => go({ view: k }) }, t)),
    h('span', { class: 'muted', text: leadUI.view === 'verified'?'Source-checked requests and prospects. Buying authority, bid eligibility and closing facts may still need discovery.':leadUI.view === 'posted' ? 'Only records that pass the full customer-confirmed closing checklist.' : 'Everything, including leads on hold, weak, duplicate or do-not-contact.' }));
  const catBar = h('div', { class: 'source-bar', role: 'group', 'aria-label': 'Trade' }, ['', ...CATEGORIES].map(k => {
    const n = mine.filter(c => !k || c.category === k).reduce((a, c) => a + c.n, 0);
    return n || !k ? h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(leadUI.category === k), onclick: () => go({ category: k }) }, `${k || 'All trades'} · ${n.toLocaleString()}`) : null;
  }));
  const filters = kind === 'prospect'
    ? h('div', { class: 'lane-bar', role: 'group', 'aria-label': 'Lane' }, Object.keys(LANE_NAMES).map(k =>
        h('button', { type: 'button', class: 'lane', 'aria-pressed': String(leadUI.lane === k), onclick: () => go({ lane: k }) },
          h('b', { text: LANE_NAMES[k] }), h('span', { text: String(mine.filter(c => k === 'all' || c.lane === k).reduce((a, c) => a + c.n, 0)) }), LANE_HINT[k] ? h('small', { text: LANE_HINT[k] }) : null)))
    : null;
  const inView = mine.filter(c => (kind !== 'prospect' || leadUI.lane === 'all' || c.lane === leadUI.lane) && (!leadUI.category || c.category === leadUI.category));
  const names = stageNames(), keys = Object.keys(names);
  const pick = k => { go({ stage: k }); setTimeout(() => $('lead-tab-' + k)?.focus(), 300); };
  const tabs = h('div', { class: 'tabs lead-tabs', role: 'tablist', 'aria-label': 'Lead status' }, keys.map((k, i) =>
    h('button', { type: 'button', role: 'tab', id: 'lead-tab-' + k, 'aria-selected': String(leadUI.stage === k), tabindex: leadUI.stage === k ? 0 : -1, onclick: () => pick(k),
      onkeydown: e => { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (s) { e.preventDefault(); pick(keys[(i + s + keys.length) % keys.length]); } } },
      names[k], h('span', { class: 'tab-count', text: String(inView.filter(c => c.stage === k).reduce((a, c) => a + c.n, 0)) }))));
  let searchTimer;
  const search = h('label', { class: 'search-line' }, h('span', { 'aria-hidden': 'true', text: '⌕' }),
    h('input', { type: 'search', value: leadUI.q, placeholder: 'Search name, phone, trade, address…', 'aria-label': 'Search leads', oninput: e => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { leadUI.q = e.target.value.trim(); go({}); }, 350); } }));
  const rows = d.rows;
  const list = h('div', { class: 'lead-list' }, search,
    rows.length ? rows.map(l => h('button', { type: 'button', class: 'lead-row' + (l.dnc ? ' dnc' : ''), 'aria-current': String(l.id === leadUI.id), onclick: () => { leadUI.id = l.id; leadUI.lead = l; leadUI.dirty = false; leadUI.plan = null; drawLeads(root); root.querySelector('.lead-detail h2')?.focus(); } },
      h('span', { class: 'lead-id' }, h('b', { text: l.name }), h('small', { text: [l.category || l.trade,l.opportunity?.ready?l.opportunity.label:'',l.rating ? `${l.rating}★ · ${l.reviews} reviews` : '', !l.opportunity?.ready&&l.tier && l.tier !== 'solid' ? l.tier.toUpperCase() : '', l.dnc ? 'Do not contact' : ''].filter(Boolean).join(' · ') })),
      h('span', { class: 'lead-side' }, h('span', { class: 'grade', title: 'Research readiness is separate from close readiness', text: l.opportunity?.ready?'CHECKED':String(l.grade) }), h('span', { text: l.phone || (l.email ? 'Published email' : '') }), h('span', { 'aria-hidden': 'true', class: 'arrow', text: '↗' }))))
      : h('div', { class: 'ledger-empty' }, h('span', { 'aria-hidden': 'true', text: '∅' }), h('h3', { text: 'Nothing here.' }), h('p', { text: 'Try another status, lane or search, or add a lead below.' }), h('button', { type: 'button', class: 'ghost', onclick: () => go({ view:'verified', stage:kind === 'job' ? 'available' : 'new', lane:'all', category:'', source:'', q:'' }) }, 'Show current researched leads')),
    h('p', { class: 'result-count', text: `Showing ${rows.length} of ${d.total}` }),
    rows.length < d.total ? h('button', { type: 'button', class: 'ghost', onclick: action(async () => loadLeads(rows.length)) }, 'Show 100 more') : null,
    addLeadForm(kind));
  const lead = leadUI.lead && leadUI.lead.id === leadUI.id ? leadUI.lead : rows.find(l => l.id === leadUI.id);
  const old = keepDetail ? root.querySelector('.lead-detail') : null;
  const advanced = h('details', { class: 'hub-tools', open: leadUI.view === 'all' }, h('summary', { text: 'Refine business needs' }), filters);
  const help = h('details', { class:'hub-tools' }, h('summary', { text:'How to work a prospect — step by step' }), guide);
  const share = kind === 'prospect' ? h('details', { class:'hub-tools' }, h('summary', { text:'Show customers an example — copy link or email' }), exampleShare()) : null;
  root.replaceChildren(...[sections, viewBar, catBar, tabs, h('h3', { text:`${d.total} ${kind === 'prospect' ? 'business prospects' : 'work opportunities'} in this list` }), h('div', { class: 'lead-board' }, list, old || leadDetail(lead, d)), share, help, advanced, tools, reporting].filter(Boolean));
}

function customersView(d) {
  const { customers, commission } = d;
  return h('section', { class: 'customer-ledger' }, h('h2', { text: 'Customers' }),
    h('p', { class: 'muted', text: 'Everyone you closed, first customer first. Job leads you assign to them are counted here.' }),
    customers.length ? h('ol', { class: 'customer-list' }, customers.map((c, i) => {
      const setupIn = h('input', { type: 'number', min: 0, value: c.setup_cents / 100, 'aria-label': 'Up front, dollars' });
      const monthlyIn = h('input', { type: 'number', min: 0, value: c.monthly_cents / 100, 'aria-label': 'Monthly, dollars' });
      return h('li', { class: 'customer-row' },
        h('span', { class: 'cust-num', text: '#' + (i + 1) }),
        h('span', { class: 'lead-id' }, h('b', { text: c.name }), h('small', { text: `${(d.plans.find(p => p.id === c.plan) || {}).name || 'Custom'} · since ${when(c.closed_at).split(',')[0]} · ${c.leads_assigned} job leads assigned` })),
        h('span', { class: 'cust-money' }, h('b', { text: [c.setup_cents ? usd(c.setup_cents) + ' up front' : '', c.monthly_cents ? usd(c.monthly_cents) + '/mo' : ''].filter(Boolean).join(' + ') || 'Amounts not set' }),
          h('small', { text: `Rep cut ${usd(Math.round(c.setup_cents * commission.setup))} + ${usd(Math.round(c.monthly_cents * commission.monthly))}/mo` })),
        h('details', { class: 'cust-edit' }, h('summary', { text: 'Edit' }),
          h('div', { class: 'lead-grid' }, h('div', {}, ...field('Up front ($)', setupIn)), h('div', {}, ...field('Monthly ($)', monthlyIn))),
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'small', onclick: action(async () => { await api('/api/lead/update', { lead_id: c.id, setup: setupIn.value || 0, monthly: monthlyIn.value || 0 }); await loadLeads(); toast('Amounts saved.'); }) }, 'Save amounts'),
            c.client_id ? h('button', { type: 'button', class: 'ghost small', onclick: () => ownerGo('client', c.client_id) }, 'Open account ↗') : null)));
    })) : h('p', { class: 'muted', text: 'No customers yet. Close a sale in Sell FlowHQ.' }));
}

function addLeadForm(kind) {
  const sel = (name, opts, v) => h('select', { name }, Object.entries(opts).filter(([k]) => k !== 'all').map(([k, t]) => h('option', { value: k, text: t, selected: k === v })));
  const f = h('form', { class: 'lead-add', onsubmit: action(async () => {
    const g = n => f.elements[n]?.value;
    const { id } = await api('/api/leads', { kind, name: g('name'), trade: g('trade'), category: g('trade'), phone: g('phone'), email: g('email'), address: g('address'), rating: g('rating') ?? '', reviews: g('reviews') ?? 0, lane: g('lane'), need: g('need'), notes: g('notes') });
    f.reset(); go({ id, stage: kind === 'job' ? 'available' : 'new', lane: kind === 'job' ? 'all' : g('lane') || 'all', q: '' }); toast('Added to the hub.');
  }) },
  ...field('Business name', inp('name', 'text', { maxlength: 160 })),
  h('div', { class: 'lead-grid' }, h('div', {}, ...field(kind === 'job' ? 'What they need' : 'Trade', h('input', { name: 'trade', placeholder: kind === 'job' ? 'e.g. walk-in cooler repair' : 'e.g. mobile mechanic', maxlength: 80 }))), h('div', {}, ...field('Phone', h('input', { name: 'phone', type: 'tel', maxlength: 40 })))),
  h('div', { class: 'lead-grid' }, h('div', {}, ...field('Email', h('input', { name: 'email', type: 'email', maxlength: 160 }))), h('div', {}, ...field('Address', h('input', { name: 'address', maxlength: 200 })))),
  kind === 'prospect' ? [h('div', { class: 'lead-grid' }, h('div', {}, ...field('Google rating', h('input', { name: 'rating', type: 'number', min: 0, max: 5, step: 0.1 }))), h('div', {}, ...field('Reviews', h('input', { name: 'reviews', type: 'number', min: 0 })))),
    h('div', { class: 'lead-grid' }, h('div', {}, ...field('Lane', sel('lane', LANE_NAMES, leadUI.lane === 'all' ? 'no_site' : leadUI.lane))), h('div', {}, ...field('They need', sel('need', NEED_NAMES, leadUI.lane === 'leads' ? 'leads' : 'website'))))] : null,
  ...field('Notes', h('textarea', { name: 'notes', rows: 2, maxlength: 4000 })),
  h('button', { type: 'submit', text: 'Add to hub ↗' }));
  return h('details', { class: 'lead-add-wrap' }, h('summary', { text: kind === 'job' ? '+ Add a job lead' : '+ Add a prospect' }), f);
}

function leadDetail(l, d) {
  if (!l) return h('section', { class: 'lead-detail empty' }, h('p', { class: 'eyebrow', text: 'LEAD / SELECT' }), h('h2', { tabindex: -1, text: 'Pick a lead to work it.' }),
    h('p', { class: 'muted', text: leadUI.section === 'job' ? 'See why it is hot, the contact, and assign it to a customer.' : 'You get the call script, the prices to offer, and the button to mark the sale closed.' }),
    h('p', { class: 'muted', text: 'The hub refreshes on its own when anything changes.' }));
  const { plans, commission, customers } = d, job = l.kind === 'job';
  const markDirty = () => { leadUI.dirty = true; };
  const notes = h('textarea', { rows: 3, maxlength: 4000, oninput: markDirty, placeholder: 'What they said, best time to call back, owner name…' }); notes.value = l.notes || '';
  const laneSel = job ? null : h('select', { onchange: markDirty }, Object.entries(LANE_NAMES).filter(([k]) => k !== 'all').map(([k, t]) => h('option', { value: k, text: t, selected: k === l.lane })));
  const needSel = job ? null : h('select', { onchange: markDirty }, Object.entries(NEED_NAMES).map(([k, t]) => h('option', { value: k, text: t, selected: k === l.need })));
  const save = async (extra = {}, msg = 'Saved.') => {
    await api('/api/lead/update', { lead_id: l.id, notes: notes.value, ...(job ? {} : { lane: laneSel.value, need: needSel.value }), ...extra });
    leadUI.dirty = false; if (extra.stage) leadUI.stage = extra.stage; await loadLeads(); toast(msg);
  };
  const tel = (l.phone || '').replace(/[^\d+]/g, '');
  const names = job ? JOB_STAGE_NAMES : LEAD_STAGE_NAMES;
  const out = [h('p', { class: 'eyebrow', text: `${job ? 'JOB LEAD' : 'PROSPECT'} / ${(names[l.stage] || l.stage).toUpperCase()}${l.dnc ? ' / DO NOT CONTACT' : ''}` }),
    h('h2', { tabindex: -1, text: l.name }),
    h('p', { class: 'muted', text: [l.category || l.trade, l.rating ? `${l.rating}★ from ${l.reviews} Google reviews` : '',l.opportunity?.ready?l.opportunity.label:`Research rank ${l.grade}/100 (${l.tier})`, SOURCE_NAMES[l.source_system] || l.source_system].filter(Boolean).join(' · ') }),
    h('dl', { class: 'lead-facts' }, [['Contact', l.contact_name], ['Phone', l.phone], ['Email', l.email], ['Address', l.address], ['Website', l.website]].filter(([, v]) => v).flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])),
    l.summary ? h('p', { class: 'hint', text: l.summary }) : null,
    h('div', { class: 'row lead-actions' },
      tel && !l.dnc ? h('a', { class: 'button', href: 'tel:' + tel }, 'Call ' + l.phone) : null,
      tel && !l.dnc ? h('a', { class: 'button ghost', href: 'sms:' + tel }, 'Text') : null,
      /^https:\/\//.test(l.source) ? h('a', { class: 'button ghost', href: l.source, target: '_blank', rel: 'noopener noreferrer' }, 'Source ↗') : null,
      l.client_id ? h('button', { type: 'button', class: 'ghost', onclick: () => ownerGo('client', l.client_id) }, 'Open account ↗') : null)];
  if(l.opportunity?.ready){
    const r=l.opportunity.research;
    out.push(h('section',{class:'next-step-card'},h('p',{class:'eyebrow',text:l.opportunity.label.toUpperCase()}),h('h3',{text:'Your next action'}),h('p',{text:r.next_step}),
      h('p',{class:'muted',text:'Source checked '+r.checked_at+' · Recheck by '+when(r.expires_at)}),
      h('a',{class:'button ghost',href:r.source_url,target:'_blank',rel:'noopener noreferrer',text:'Open primary source ↗'}),
      h('h3',{text:'Verified public facts'}),h('ul',{},r.facts.map(f=>h('li',{},f.text,' ',h('a',{href:f.source_url,target:'_blank',rel:'noopener noreferrer',text:'Source ↗'})))),
      h('p',{text:r.fit_reason}),h('aside',{class:'system-guidance'},h('span',{class:'system-label-inline',text:'STILL TO VERIFY BEFORE A QUOTE OR CLOSE'}),h('ul',{},r.discovery_gaps.map(text=>h('li',{text})))),
      h('p',{class:'muted',text:'Published contact details are not proof of reachability or permission for unrelated marketing. This is not a guaranteed job, bid-ready package or closed sale.'})));
  }
  if (!job && l.stage !== 'closed') out.push(prospectCloseGuide(l));
  if (l.quality && d.qualityFields) {
    const checks=h('form',{onsubmit:action(async()=>{
      const qualification=Object.fromEntries(d.qualityFields.map(f=>[f.id,checks.elements[f.id]?.value||'']));
      const contacts=Object.fromEntries(['contact_name','phone','email','address'].map(k=>[k,checks.elements[k].value]));
      const r=await api('/api/lead/qualify',{lead_id:l.id,qualification,...contacts});leadUI.dirty=false;await loadLeads();toast(r.quality.complete?'Checklist complete. Ranking and duplicate checks still apply.':`Saved. ${r.quality.missing.length} requirements remain.`);
    })});
    checks.append(h('h4',{text:'1. Confirm the contact'}));
    for(const [id,label,type] of [['contact_name','Decision-maker name','text'],['phone','Direct phone','tel'],['email','Direct email','email'],['address','Service location / address','text']])checks.append(...field(label,h('input',{name:id,type,value:l[id]||'',oninput:markDirty})));
    for(const f of d.qualityFields.filter(f=>f.id!==(job?'offer_fit':'job_details'))){
      if(f.id==='confirmed_need')checks.append(h('h4',{text:'2. Understand their need and benefit'}));
      if(f.id==='contact_basis')checks.append(h('h4',{text:'3. Verify evidence and the next step'}));
      const input=h('input',{name:f.id,type:f.type,value:l.quality.data[f.id]||'',maxlength:1500,oninput:markDirty});
      checks.append(...field(f.label,input));
    }
    checks.append(h('button',{type:'submit',text:'Save & check completeness'}));
    const qualityCard=h('section',{class:'quality-check'},h('h3',{text:l.quality.complete?'Complete checklist':'Closing information still needed'}),
      h('p',{class:'muted',text:'Complete means documented and ready for the next sales step. It does not guarantee a sale. Never guess missing details.'}),
      h('ul',{},l.quality.missing.map(text=>h('li',{text}))),
      h('details',{},h('summary',{text:'Complete the lead checklist'}),checks));
    out.push(l.opportunity?.ready?h('details',{class:'progress-details'},h('summary',{text:'Close-ready checklist — discovery required'}),qualityCard):qualityCard);
  }
  if (job) {
    const assign = h('select', { 'aria-label': 'Assign to customer' }, h('option', { value: '', text: 'Not assigned' }), customers.filter(c => c.client_id).map(c => h('option', { value: c.client_id, text: c.name, selected: c.client_id === l.assigned_client })));
    out.push(h('div', { class: 'stage-buttons', role: 'group', 'aria-label': 'Lead status' }, Object.keys(JOB_STAGE_NAMES).map(s => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(l.stage === s), onclick: action(async () => save({ stage: s }, 'Marked ' + JOB_STAGE_NAMES[s] + '.')) }, JOB_STAGE_NAMES[s]))),
      h('div', { class: 'assign-row' }, ...field('Customer this lead goes to', assign), h('button', { type: 'button', onclick: action(async () => save({ assigned_client: assign.value || null }, assign.value ? 'Assigned.' : 'Unassigned.')) }, 'Save assignment')),
      h('p', { class: 'muted small-print', text: 'Sending leads to customers is the next step we are building. For now, assign and mark Sent when you hand it over.' }));
  } else if (l.stage === 'closed') {
    const plan = plans.find(p => p.id === l.plan);
    out.push(h('div', { class: 'closed-banner' }, h('b', { text: '✓ Closed' }),
      h('span', { text: `${plan?.name || 'Custom'} · ${[l.setup_cents ? usd(l.setup_cents) + ' up front' : '', l.monthly_cents ? usd(l.monthly_cents) + '/mo' : ''].filter(Boolean).join(' + ') || 'amounts not set'} · ${when(l.closed_at)}` }),
      h('span', { class: 'muted', text: `Rep cut: ${usd(Math.round(l.setup_cents * commission.setup))} now, ${usd(Math.round(l.monthly_cents * commission.monthly))}/mo for 12 months` })),
      h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { if (confirm('Reopen this sale? It moves back to Interested.')) await save({ stage: 'interested' }, 'Sale reopened.'); }) }, 'Reopen sale'));
  } else {
    const script = callScript(l);
    out.push(h('div', { class: 'stage-buttons', role: 'group', 'aria-label': 'Move this lead' }, ['new', 'contacted', 'interested', 'lost'].map(s => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(l.stage === s), onclick: action(async () => save({ stage: s }, 'Moved to ' + LEAD_STAGE_NAMES[s] + '.')) }, LEAD_STAGE_NAMES[s]))),
      h('div', { class: 'script-box' }, h('div', { class: 'section-head' }, h('h3', { text: 'Call script' }), h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { await navigator.clipboard.writeText(script); toast('Script copied.'); }) }, 'Copy')), h('pre', { text: script })),
      h('a',{class:'button ghost',href:WORKING_EXAMPLE,target:'_blank',rel:'noopener noreferrer',text:'See a working example — V Performance ↗'}),
      h('p',{class:'muted',text:'Use this as a website example. Verify any feature or integration before offering it to this customer.'}),
      pricing(l, plans, commission));
  }
  out.push(job ? null : h('div', { class: 'lead-grid' }, h('div', {}, ...field('Lane', laneSel)), h('div', {}, ...field('They need', needSel))), ...field('Notes', notes),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', onclick: action(async () => save()) }, 'Save notes'),
      h('button', { type: 'button', class: 'ghost small danger', onclick: action(async () => { if (!confirm(`Delete ${l.name} from the hub? This cannot be undone.`)) return; await api('/api/lead/delete', { lead_id: l.id }); go({}); toast('Deleted.'); }) }, 'Delete')));
  return h('section', { class: 'lead-detail' }, out);
}

function pricing(l, plans, commission) {
  const groups = l.need === 'website' ? ['website', 'custom'] : l.need === 'leads' ? ['leads', 'custom'] : ['website', 'leads', 'custom'];
  const shown = plans.filter(p => groups.includes(p.group));
  if (!shown.some(p => p.id === leadUI.plan)) leadUI.plan = (shown.find(p => p.id === (l.need === 'leads' ? 'fix_founding' : l.lane === 'hot' ? 'growth_founding' : 'launch') && !(p.founding && !p.spots_left)) || shown[0]).id;
  const setupIn = h('input', { type: 'number', min: 0, step: 1, placeholder: '0', 'aria-label': 'Up front, dollars' });
  const monthlyIn = h('input', { type: 'number', min: 0, step: 1, placeholder: '0', 'aria-label': 'Monthly, dollars' });
  const summary = h('p', { class: 'deal-summary', 'aria-live': 'polite' });
  const createAcct = h('input', { type: 'checkbox', checked: !l.client_id && l.need !== 'leads' });
  const amounts = () => { const p = plans.find(x => x.id === leadUI.plan); return p.id === 'custom' ? [Math.round((Number(setupIn.value) || 0) * 100), Math.round((Number(monthlyIn.value) || 0) * 100)] : [p.setup * 100, p.monthly * 100]; };
  const update = () => {
    const [s, m] = amounts();
    summary.textContent = `They pay ${[s ? usd(s) + ' up front' : '', m ? usd(m) + '/mo' : ''].filter(Boolean).join(' + ') || 'nothing yet'}. Rep cut: ${usd(Math.round(s * commission.setup))} now${m ? ` + ${usd(Math.round(m * commission.monthly))}/mo` : ''}.`;
    custom.hidden = leadUI.plan !== 'custom';
    boxes.querySelectorAll('.price-box').forEach(b => b.setAttribute('aria-checked', String(b.dataset.plan === leadUI.plan)));
  };
  const GROUP = { website: 'New customers · website plans', leads: 'More jobs · FlowHQ Fix List', custom: 'Something else' };
  const boxes = h('div', { class: 'price-groups', role: 'radiogroup', 'aria-label': 'What they are paying for' }, groups.map(g => h('div', { class: 'price-group' },
    h('p', { class: 'eyebrow', text: GROUP[g].toUpperCase() }),
    h('div', { class: 'price-grid' }, shown.filter(p => p.group === g).map(p => {
      const full = p.founding && !p.spots_left;
      return h('button', { type: 'button', role: 'radio', class: 'price-box', 'data-plan': p.id, disabled: full, 'aria-checked': 'false', onclick: () => { leadUI.plan = p.id; update(); } },
        h('span', { class: 'price-name', text: p.name }),
        p.id === 'custom' ? h('b', { class: 'price', text: 'Your number' }) : h('b', { class: 'price', text: [p.setup ? `$${p.setup.toLocaleString()}${p.monthly ? ' +' : ' once'}` : '', p.monthly ? `$${p.monthly}/mo` : '', !p.setup && !p.monthly ? 'Free' : ''].filter(Boolean).join(' ') }),
        h('small', { text: p.note }),
        p.founding ? h('span', { class: 'spots', text: full ? 'Founding spots full' : `${p.spots_left} of ${p.founding} founding spots left` }) : null);
    })))));
  const custom = h('div', { class: 'lead-grid custom-price' }, h('div', {}, ...field('Up front ($)', setupIn)), h('div', {}, ...field('Monthly ($)', monthlyIn)));
  setupIn.addEventListener('input', update); monthlyIn.addEventListener('input', update);
  const close = h('button', { type: 'button', class: 'close-sale', onclick: action(async () => {
    const [s, m] = amounts(); const p = plans.find(x => x.id === leadUI.plan);
    if (!confirm(`Mark ${l.name} closed on ${p.name}? ${summary.textContent}`)) return;
    await api('/api/lead/close', { lead_id: l.id, plan: p.id, setup: s / 100, monthly: m / 100, create_account: createAcct.checked });
    leadUI.dirty = false; leadUI.stage = 'closed'; await refresh(); await loadLeads();
    toast(createAcct.checked ? 'Sale closed. Their FlowHQ account is on Overview.' : 'Sale closed.');
  }) }, '✓ Mark closed');
  if(!l.quality?.complete){close.disabled=true;close.title='Complete the lead checklist first.';}
  const wrap = h('div', { class: 'pricing' }, h('h3', { text: 'What are they paying?' }), boxes, custom, summary,
    !l.quality?.complete?h('p',{class:'hint',text:'Before closing: complete the contact, need, customer benefit and next-step checklist above.'}):null,
    h('label', { class: 'check' }, createAcct, 'Also create their FlowHQ account (starts at Prospect)'), close);
  update();
  return wrap;
}

function callScript(l) {
  const me = (state.dash?.user?.name || 'your name').split(' ')[0];
  const q = l.quality?.data || {};
  return [
    `PREP: Check the source, named decision-maker, contact basis and do-not-contact status. Missing evidence is a question, never a sales claim.`,
    `OPEN: "Hi, this is ${me} with FlowHQ. Is now a suitable time for a short question about how ${l.name} handles new work?"`,
    `1 / WHY THEY NEED IT: "What is getting in the way of your business right now: missed calls, booking appointments, no-shows, quoting, keeping the schedule full, or something else?"`,
    `2 / CUSTOMER BENEFIT: "What does that problem cost in staff time or profitable jobs? What would improving it let you do?"`,
    `Recorded need: ${q.confirmed_need || 'Not confirmed — ask first.'}`,
    `Recorded business impact: ${q.business_impact || 'Not confirmed — do not assume savings or demand.'}`,
    `3 / CHECK THE NUMBERS: "What is your current baseline, and what improvement would make a solution worth its total cost?" Use customer-provided figures. Profit per extra job means revenue less variable costs. Account for setup, monthly fees and implementation time; do not count the same benefit twice.`,
    `4 / MATCH THE SOLUTION: Only demonstrate capabilities that solve the confirmed problem. For appointment scheduling, first confirm missed bookings, no-shows or time spent arranging visits, then show the booking workflow. Do not promise more appointments or assume integrations work.`,
    `WORKING EXAMPLE: ${WORKING_EXAMPLE} — V Performance. Ask permission to share it after confirming their need. This is a website example, not proof of results or every proposed feature.`,
    `5 / VERIFY FIT: "Do you have capacity for the work? Who approves a new tool? Which existing systems, budget and timing must we work with?"`,
    `6 / NEXT STEP: If value and fit are clear, agree to a focused demonstration or written quote using owner-approved claims and prices. If value is unclear, keep researching or mark it unqualified.`,
    `PRICE QUESTION: Review the approved written scope and total cost in relation to their confirmed benefit. No invented discounts, free leads, exclusivity, delivery dates or ROI guarantees.`,
    `ALREADY BUSY: "Would solving this still save useful time or improve the work you already have?" If not, do not push extra work.`,
    `NOT INTERESTED / STOP: Thank them, stop, and record the do-not-contact request. Do not turn a refusal into another pitch.`,
    `CLOSE: "Based on the problem and success measure we agreed on, would a demonstration be useful?" Record the agreed next action, owner and date. Do not send anything without separate authorization.`
  ].join('\n\n');
}

function exampleMessage(l) {
  const me = (state.dash?.user?.name || 'Your name').split(' ')[0];
  return `Subject: Website example${l ? ' for ' + l.name : ' from FlowHQ'}\n\nHi${l?.contact_name ? ' ' + l.contact_name : ''},\n\nHere is a live website example you can explore:\n${WORKING_EXAMPLE}\n\nBefore recommending anything, I would like to understand how you handle new inquiries, quotes and appointments, and what you would like to improve. Are you looking for more customers, easier scheduling, better follow-up, or something else?\n\nIf it looks useful, would you be open to a short walkthrough focused on your business? We can confirm the scope, features and full price together before you decide.\n\n${me}\nFlowHQ`;
}

function copyTextBox(label, text) {
  const box = h('textarea', { rows: label === 'Example link' ? 2 : 7, readonly: true, 'aria-label': label });
  box.value = text;
  return h('div', { class: 'share-copy' }, box, h('button', { type: 'button', class: 'ghost small', onclick: action(async () => {
    try { await navigator.clipboard.writeText(text); toast(label + ' copied.'); }
    catch { box.focus(); box.select(); toast('Text selected. Use Copy on your device.'); }
  }), text: 'Copy ' + label.toLowerCase() }));
}

function exampleShare(l) {
  return h('section', { class: 'card example-share', 'aria-label': 'Customer website example' },
    h('p', { class: 'eyebrow', text: 'SHOW YOUR CUSTOMER' }), h('h3', { text: 'A real website to explore.' }),
    h('p', { text: 'V Performance — use this example in an email, text or live walkthrough.' }),
    h('a', { class: 'button ghost', href: WORKING_EXAMPLE, target: '_blank', rel: 'noopener noreferrer', text: 'Open example website ↗' }),
    copyTextBox('Example link', WORKING_EXAMPLE),
    h('details', {}, h('summary', { text: l ? 'Copy an email for ' + l.name : 'Copy a ready-to-paste email' }), copyTextBox('Example email', exampleMessage(l))),
    h('p', { class: 'muted', text: 'An example of the website design. Confirm proposed features and integrations before offering them. Copying does not send anything.' }));
}

function prospectCloseGuide(l) {
  const me = (state.dash?.user?.name || 'your name').split(' ')[0];
  const q = l.quality?.data || {};
  const focus = l.need === 'leads' ? 'bringing in the right jobs without overloading your schedule' : l.need === 'both' ? 'turning website inquiries into the right booked jobs' : 'making website inquiries, quotes and appointment requests easier to handle';
  const intro = `Hi, this is ${me} with FlowHQ. Am I speaking with the person who handles the website or customer inquiries for ${l.name}? Is now a good time for a quick question? ${q.confirmed_need ? 'You mentioned: ' + q.confirmed_need + '. Is that still your priority?' : 'Would ' + focus + ' be useful to you, or is something else more important right now?'}`;
  const steps = [
    ['Confirm the problem', `How does ${l.name} handle calls, quotes and bookings today? What gets missed or takes too much time? What would you like to improve?`],
    ['Check the benefit and fit', 'What would fixing that change for you? Do you have capacity for more work, or is saving time the priority? Who makes this decision, and what budget and timing work?'],
    ['Show the example', 'May I show you this V Performance website? Which part would help your business? Let us focus the walkthrough on the problem you described.'],
    ['Agree on the offer', 'Let us review the pages, features, responsibilities, timeline and full setup and recurring cost in writing. Does this scope solve the need we agreed on?'],
    ['Answer the concern', 'What would you need clarified before deciding? Is the main concern cost, timing, the scope, or something else?'],
    ['Ask for the decision', 'Are you comfortable moving forward with this written scope and price? If you need time, would you like to agree on a follow-up date?'],
    ['Record and onboard', 'I will share your client intake link so we can collect the details and confirm the next milestone. Who should receive it, and when can we review the completed intake?']
  ];
  const tasks = [
    'Record their answer and the problem in the checklist. Update your understanding before pitching.',
    'Save their desired result, capacity, decision maker, budget and timing. Stop if the offer does not fit.',
    'Share the example link below. Demonstrate only features relevant to their stated need.',
    'Prepare the written scope using approved claims and prices. Confirm technical feasibility before promising a feature or delivery date.',
    'Save the concern and your answer. Arrange a follow-up only if they want one; record any stop-contact request.',
    'Record written acceptance and agreed terms. Complete the closing checklist before using Mark closed. A verbal interest or follow-up date is not a closed sale.',
    'Open the client account, create the invite and share it directly. Track any agreed payment through the existing approved payment process; closing a lead does not charge them.'
  ];
  const delivery = [
    ['Collect website requirements', 'Which services, service areas, contact details, photos, logo and main customer action should the website show?', 'Send the client intake link. Collect approved content, desired pages, domain ownership and required integrations. Use secure access invitations rather than asking for passwords in notes.'],
    ['Build and review the preview', 'Does this preview represent your business correctly? What needs changing before you approve it?', 'Build against the agreed scope. Share a preview, gather corrections and obtain recorded approval. A sales close does not automatically build the website.'],
    ['Test and approve launch', 'Can we confirm the contact details, where inquiries arrive, and your approval to publish this version?', 'Test mobile and desktop navigation, accessibility, forms, notifications and any agreed booking flow end to end. Resolve failures, confirm domain and hosting arrangements, and obtain launch approval.'],
    ['Publish and hand over', 'Let us open your live website together and try a customer inquiry. Who should receive requests and manage future updates?', 'Publish the approved version, verify the live domain and inquiry delivery, provide access and a short walkthrough, and confirm support and renewal responsibilities. Record the result and follow-up date.']
  ];
  const script = 'PHASE 1 — WIN THE CLIENT\n\nINTRODUCTION — START HERE\n' + intro + '\n\n' + steps.map(([title, prompt], i) => `${i + 1}. ${title}\nSAY / ASK: ${prompt}\nYOUR TASK: ${tasks[i]}`).join('\n\n') + '\n\nPHASE 2 — SET UP AND LAUNCH THEIR WEBSITE\nOnly after the client agrees to a website scope.\n\n' + delivery.map(([title,prompt,task],i)=>`${i+1}. ${title}\nSAY / ASK: ${prompt}\nYOUR TASK: ${task}`).join('\n\n');
  return h('section', { class: 'prospect-close-guide' }, h('h3', { text: 'Your steps to close this prospect' }),
    h('aside', { class: 'system-guidance' }, h('b', { text: 'YOUR INSTRUCTIONS' }), h('p', { text: 'Work in order. Ask the customer first, then save their answers. The wording below is a prompt you can use in your own voice.' })),
    l.opportunity?.research?.next_step ? h('p', { class: 'hint', text: 'Start with this prospect: ' + l.opportunity.research.next_step }) : null,
    h('h3', { text: 'Phase 1 — Win the client' }),
    h('section', { class: 'next-step-card' }, h('h4', { text: 'Introduction — start here' }), h('p', { text: intro }), h('small', { text: q.confirmed_need ? 'Uses the customer’s recorded need. Confirm it is still current.' : 'A possible benefit to ask about, not an established need.' })),
    h('ol', {}, steps.map(([title, prompt], i) => h('li', {}, h('h4', { text: title }), h('p', {}, h('b', { text: 'SAY / ASK: ' }), prompt), h('aside', { class: 'system-guidance' }, h('b', { text: 'YOUR TASK' }), h('p', { text: tasks[i] }))))),
    h('h3', { text: 'Phase 2 — Set up and launch their website' }),
    h('p', { class: 'hint', text: 'Start only after they agree to a website scope. These are your delivery tasks; they do not run automatically. For a lead-only sale, use the agreed lead-service onboarding instead.' }),
    h('ol', {}, delivery.map(([title,prompt,task])=>h('li',{},h('h4',{text:title}),h('p',{},h('b',{text:'SAY / ASK: '}),prompt),h('aside',{class:'system-guidance'},h('b',{text:'YOUR TASK'}),h('p',{text:task}))))),
    copyTextBox('Closing guide', script), exampleShare(l));
}
