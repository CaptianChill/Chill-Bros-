// FlowBuilt Lead finder (owner only). Uses h, api, action, toast, field, state, refresh, render, ownerGo from app.js.
const LANE_NAMES = { all: 'Everyone', hot: 'Actively looking', no_site: 'Needs a website', leads: 'Has a site, needs jobs', research:'Not a fit yet' };
const LANE_HINT = { hot: 'Start here. They are asking for work or help right now.', no_site: 'Confirm whether their current website meets their needs. Consider the $125 Google listing setup, or the $299 one-page website.', leads: 'Website exists; diagnose the Google issue before recommending the $125 Google listing setup.', research:'Restaurants, clinics and unclear fits. Skip for now.' };
const NEED_NAMES = { google: 'Get Found on Google', website: 'Website', fresh: 'Keep It Fresh', unsure: 'Not sure yet', leads: 'More jobs', both: 'Website + more jobs' };
const LEAD_STAGE_NAMES = { new: 'Target', contacted: 'Met', checked: 'Check sent', interested: 'Offer made', closed: 'Won', lost: 'Not now', archived:'Archived' };
const NEXT_DAYS = { contacted: 1, checked: 2, interested: 2, lost: 60 };
const ctToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const plusDays = n => { const d = new Date(ctToday() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const JOB_STAGE_NAMES = { available: 'Available', assigned: 'Assigned', sent: 'Sent', won: 'Won', dead: 'Dead' };
const SOURCE_NAMES = { official_procurement:'Official procurement',revenue_radar: 'Revenue Radar', new_construction: 'New construction', trade_lists: 'Trade contact lists', vehicle_radar: 'Vehicle Radar', leadbiz_buyers: 'Fix List buyer list', tx_licenses: 'TX license list', osm_trades: 'Map listings (OpenStreetMap)', website_fit_review: 'Website fit review', website_form: 'FlowBuilt website form', places_research: 'Business research', manual: 'Added by hand', ask_claude: 'Ask Claude' };
// Who each lead is for (set by the lead bot). The offer, starter step and pay links come from the live pricing sheet.
const FIT_NAMES = { all: 'Everyone', website: 'Needs a website', software: 'Has a website', flowfix: 'Contractors', chillpros: 'Chill Pros service' };
const FIT_HINT = { website: 'No real website. Offer the one-page website ($299), or the $125 Google listing setup first. Unsure? Do the free Google check with them.', software: 'Has a website. Offer the Google listing setup ($125); quote monthly upkeep in writing.', flowfix: 'Contractors. Offer the Google listing setup ($125). Confirm current lead availability and permission before quoting.', chillpros: 'Restaurants, schools, hotels. Hand to Chill Pros for a service quote.' };
const FIT_SHORT = { website: 'NEEDS WEBSITE', software: 'HAS A SITE', flowfix: 'CONTRACTOR', chillpros: 'CHILL PROS', job: 'REPAIR JOB' };
const OFFERS = {
  website: { offer: 'One-page website', price: '$299 (50% down; balance on approval)', link: '', starter: 'Google listing setup, $125', starterLink: '' },
  software: { offer: 'Google listing setup', price: '$125 (one time; 50% down)', link: '', starter: 'Free Google check', starterLink: '' },
  flowfix: { offer: 'Google listing setup', price: '$125 (one time; 50% down)', link: '', starter: 'Free Google check', starterLink: '' },
  chillpros: { offer: 'Chill Pros service call or maintenance plan', price: 'Quoted after a site visit', link: '', starter: '', starterLink: '' },
  job: { offer: 'Sell on FlowFix List', price: 'Qualification and exclusivity depend on the selected tier', link: '', starter: '', starterLink: '' } };
const HUB = { prospect: 'Business prospects', job: 'Work opportunities', customers: 'Closed sales' };
const CATEGORIES = ['HVAC', 'Refrigeration', 'Cooking equipment', 'Auto', 'Other trades'];
const leadUI = { target: '', fit: 'all', view: 'vetted', category: '', section: 'prospect', data: null, lane: 'all', stage: 'new', source: '', q: '', id: null, lead: null, dirty: false, plan: null, timer: null, version: '', more: [] };
const inViewCount = c => leadUI.view === 'all' || (leadUI.view === 'ready' ? c.reach : leadUI.view === 'new' ? c.reach && c.fresh : leadUI.view === 'verified' ? c.researched : leadUI.view === 'vetted' ? c.vetted : c.posted);
const isFresh = l => l.created_at && Date.now() - Date.parse(String(l.created_at).replace(' ', 'T')) < 48 * 3600e3;
const usd = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const stageNames = () => leadUI.section === 'job' ? JOB_STAGE_NAMES : LEAD_STAGE_NAMES;

function leadsPanel() {
  const root = h('div', { id: 'leads-root', class: 'leads' });
  if (state.practice) { root.append(h('section', { class: 'card' }, h('h2', { text: 'The Lead Hub uses live data.' }), h('p', { class: 'muted', text: 'Exit practice mode to work your leads.' }))); return root; }
  if (leadUI.data) drawLeads(root); else root.append(h('p', { class: 'muted', text: 'Loading the hub…' }));
  loadLeads().catch(e => { if (e.status === 401) return showLogin(); toast(e.message, true); });
  startLeadPolling();
  return h('div', {}, askPanel(), root);
}
async function loadLeads(offset = 0) {
  const p = new URLSearchParams({ kind: leadUI.section === 'job' ? 'job' : 'prospect', offset });
  if (leadUI.section !== 'customers') { if (leadUI.section === 'prospect' && leadUI.fit !== 'all') p.set('fit', leadUI.fit); if (leadUI.section === 'prospect' && leadUI.target) p.set('target', leadUI.target); p.set('stage', leadUI.stage); if (leadUI.source) p.set('source', leadUI.source); if (leadUI.category) p.set('category', leadUI.category); p.set('view',leadUI.view); if (leadUI.q) p.set('q', leadUI.q); }
  else { p.set('stage', 'closed'); p.set('view', 'all'); }
  if (leadUI.id) p.set('id', leadUI.id);
  const [d, due, card] = await Promise.all([api('/api/leads?' + p), leadUI.section === 'prospect' && !offset ? api('/api/leads/due').catch(() => null) : null, leadUI.section === 'prospect' && !offset ? api('/api/scorecard').catch(() => null) : null]);
  if (due) leadUI.due = due; if (card) leadUI.card = card;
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
    h('button', { type: 'button', class: 'hub-section', 'aria-pressed': String(leadUI.section === k), onclick: () => go({ section: k, stage: k === 'job' ? 'available' : 'new', fit: 'all', source: '', category: '', q: '' }) },
      t, h('span', { text: String(k === 'customers' ? totals.customers : sum(c => c.kind === k && inViewCount(c))) }))));
  const b = d.bot ? JSON.parse(d.bot.detail) : null;
  const solid = sum(c => c.posted), total = sum(() => true);
  const botBar = h('section', { class: 'bot-bar', 'aria-label': 'Lead bot' },
    h('span', { class: 'bot-dot', 'aria-hidden': 'true' }),
    h('span', {}, h('b', { text: 'Lead bot' }), ` checks ${total.toLocaleString()} records. ${sum(c=>c.researched)} source-checked opportunities; ${solid} close-ready. Public requests and project prospects are labeled separately.${d.bot ? ' Last run ' + when(d.bot.created_at) + '.' : ''}`),
    h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { const r = await api('/api/hub/grade', {}); await loadLeads(); toast(`Lead bot ran. ${r.changed} leads re-graded.`); }) }, 'Re-grade now'),
    null);
  const guide = h('details', { class: 'hub-guide', 'aria-label': 'Sales steps' },
    h('summary', {}, h('span', { class: 'eyebrow', text: 'SALES IN 5 STEPS' }), ' Check, offer, get paid, deliver, keep.'),
    h('ol', {},
      h('li', {}, h('b', { text: '1. Free Google check' }), h('span', { text: 'Walk in or open a lead, pull up their Google listing with them, and go to Delivery > Free Google check. Tap through the 12 questions; the report names the 3 things costing them calls.' })),
      h('li', {}, h('b', { text: '2. Offer one price' }), h('span', { text: 'Google listing setup, $125 (50% down; balance on approval). No website? The $299 one-page site. Something broken? The $75 repair.' })),
      h('li', {}, h('b', { text: '3. Get paid first' }), h('span', { text: 'Send a verified Square invoice for the agreed scope and correct upfront amount. Never start work before payment. Then press Close sale here and pick the plan.' })),
      h('li', {}, h('b', { text: '4. Deliver' }), h('span', { text: 'Delivery builds the job: steps, texts to paste and, for websites, a starter site. They add FlowBuilt as a Manager; never take their password.' })),
      h('li', {}, h('b', { text: '5. Keep it working' }), h('span', { text: 'On delivery day, show the before-and-after and quote monthly upkeep in writing. Ask who else you should talk to.' }))));
  const tools = h('details', { class: 'hub-tools' }, h('summary', { text: 'Lead bots: run now, schedule, markets' }),
    h('p', { class: 'muted', text: 'Imported leads stay in the backend. The grader selects the posted list; it does not contact anyone or verify demand on its own.' }), botBar);
  const reporting = h('details', { class: 'hub-tools' }, h('summary', { text: 'Totals & sales summary' }), stats);
  if (leadUI.section === 'customers') { root.replaceChildren(botTop(), guide, sections, customersView(d), tools, reporting); return; }

  const kind = leadUI.section, mine = counts.filter(c => c.kind === kind && inViewCount(c));
  const VIEWS = { vetted: ['Best to call today', 'Checked by the bots: a real problem we can name, the right trade, and a phone or email. Best first, by vet score.'], ready: ['Ready to contact', 'Has a phone or email, not blocked or a duplicate. Work these first.'], new: ['New (last 48 hours)', 'Fresh from the lead bots and not worked before.'], all: ['Everything', 'Includes leads with no contact info, duplicates and do-not-contact.'], verified: ['Source-checked', 'Public facts checked by hand. Buying intent still needs a conversation.'], posted: ['Ready to close', 'Passed the full customer-confirmed closing checklist.'] };
  const viewBar = h('div', { class: 'view-bar', role: 'group', 'aria-label': 'Which leads' },
    Object.entries(VIEWS).map(([k, [t]]) => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(leadUI.view === k), onclick: () => go({ view: k }) }, t)),
    h('span', { class: 'muted', text: VIEWS[leadUI.view]?.[1] || '' }));
  const catBar = h('div', { class: 'source-bar', role: 'group', 'aria-label': 'Trade' }, ['', ...CATEGORIES].map(k => {
    const n = mine.filter(c => !k || c.category === k).reduce((a, c) => a + c.n, 0);
    return n || !k ? h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(leadUI.category === k), onclick: () => go({ category: k }) }, `${k || 'All trades'} · ${n.toLocaleString()}`) : null;
  }));
  const filters = kind === 'prospect'
    ? h('div', { class: 'lane-bar fit-bar', role: 'group', 'aria-label': 'Who the lead is for' }, Object.keys(FIT_NAMES).map(k =>
        h('button', { type: 'button', class: 'lane fit-' + k, 'aria-pressed': String(leadUI.fit === k), onclick: () => go({ fit: k }) },
          h('b', { text: FIT_NAMES[k] }), h('span', { text: mine.filter(c => k === 'all' || c.fit === k).reduce((a, c) => a + c.n, 0).toLocaleString() }), FIT_HINT[k] ? h('small', { text: FIT_HINT[k] }) : null)))
    : null;
  const TG = d.targetNames || {};
  const targetBar = kind === 'prospect' && Object.keys(TG).length ? h('section', { class: 'target-bar', 'aria-label': 'Who to call first' },
    h('p', { class: 'eyebrow', text: 'WHO TO CALL FIRST' }),
    h('div', { class: 'target-chips', role: 'group' },
      h('button', { type: 'button', class: 'target-chip', 'aria-pressed': String(!leadUI.target), onclick: () => go({ target: '' }) }, h('b', { text: 'All targets' }), h('span', { text: 'best first' })),
      Object.entries(TG).map(([k, [name, score]]) => { const t = (d.targets || []).find(x => x.target === k); return h('button', { type: 'button', class: 'target-chip tg-' + k, 'aria-pressed': String(leadUI.target === k), onclick: () => go({ target: k }) },
        h('b', { text: name }), h('span', { text: `${(t?.reach || 0).toLocaleString()} ready · score ${score}` })); })),
    h('small', { class: 'muted', text: 'Bots keep adding and checking prospects. Broken websites first, then no website, outdated websites, businesses asking for customers and newly opened ones. Towing, HVAC, auto and mobile mechanics rank higher within each group. Scores are sales-potential estimates, not measured rates.' })) : null;
  const inView = mine.filter(c => (kind !== 'prospect' || leadUI.fit === 'all' || c.fit === leadUI.fit) && (!leadUI.category || c.category === leadUI.category));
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
      h('span', { class: 'lead-id' }, h('span', { class: 'lead-tags' }, l.target && TG[l.target] && !['unchecked', 'good_site'].includes(l.target) ? h('i', { class: 'tag tg-' + l.target, text: TG[l.target][0].toUpperCase() }) : null, l.lane === 'hot' ? h('i', { class: 'tag hot', text: 'HOT' }) : null, isFresh(l) ? h('i', { class: 'tag new', text: 'NEW' }) : null, l.fit ? h('i', { class: 'tag fit-' + l.fit, text: FIT_SHORT[l.fit] || l.fit }) : null),
        h('b', { text: l.name }), l.finding ? h('small', { class: 'finding-line', text: '🔎 ' + l.finding }) : null, l.benefit ? h('small', { class: 'benefit-line', text: l.benefit }) : null, h('small', { text: [l.trade && !['multiple', 'Other trades'].includes(l.trade) ? l.trade.replace(/_/g, ' ') : l.category,l.opportunity?.ready?l.opportunity.label:'',l.rating ? `${l.rating}★ · ${l.reviews} reviews` : '', !l.opportunity?.ready&&l.tier && l.tier !== 'solid' ? l.tier.toUpperCase() : '', l.dnc ? 'Do not contact' : ''].filter(Boolean).join(' · ') })),
      h('span', { class: 'lead-side' }, h('span', { class: 'grade', title: 'Research readiness is separate from close readiness', text: l.opportunity?.ready?'CHECKED':String(l.grade) }), h('span', { text: l.phone || (l.email ? 'Published email' : '') }), h('span', { 'aria-hidden': 'true', class: 'arrow', text: '↗' }))))
      : h('div', { class: 'ledger-empty' }, h('span', { 'aria-hidden': 'true', text: '∅' }), h('h3', { text: 'Nothing here.' }), h('p', { text: 'Try another status, group or search, or add a lead below.' }), h('button', { type: 'button', class: 'ghost', onclick: () => go({ view: kind === 'job' ? 'ready' : 'vetted', stage:kind === 'job' ? 'available' : 'new', fit:'all', target:'', category:'', source:'', q:'' }) }, 'Show current researched leads')),
    h('p', { class: 'result-count', text: `Showing ${rows.length} of ${d.total}` }),
    rows.length < d.total ? h('button', { type: 'button', class: 'ghost', onclick: action(async () => loadLeads(rows.length)) }, 'Show 100 more') : null,
    addLeadForm(kind));
  const lead = leadUI.lead && leadUI.lead.id === leadUI.id ? leadUI.lead : rows.find(l => l.id === leadUI.id);
  const old = keepDetail ? root.querySelector('.lead-detail') : null;
  const advanced = null;
  const help = h('details', { class:'hub-tools' }, h('summary', { text:'How to work a prospect — step by step' }), guide);
  const share = kind === 'prospect' ? h('details', { class:'hub-tools' }, h('summary', { text:'Show customers an example — copy link or email' }), exampleShare()) : null;
  root.replaceChildren(...[botTop(), kind === 'prospect' ? salesToday() : null, guide, sections, targetBar, filters, viewBar, tabs, catBar, h('h3', { text:`${d.total} ${kind === 'prospect' ? 'business prospects' : 'work opportunities'} in this list` }), h('div', { class: 'lead-board' }, list, old || leadDetail(lead, d)), share, tools, reporting].filter(Boolean));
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
    })) : h('p', { class: 'muted', text: 'No customers yet. Close a sale in Sell FlowBuilt.' }));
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
  const nextIn = h('input', { type: 'date', value: l.next_at || '', oninput: e => { e.target.dataset.touched = '1'; markDirty(); } });
  const refIn = h('input', { type: 'text', maxlength: 120, value: l.referred_by || '', placeholder: 'Who sent them (for the $25/$50 thank-you)', oninput: markDirty });
  const whyIn = h('input', { type: 'text', maxlength: 200, value: l.lost_reason || '', placeholder: 'Price, has someone, bad timing…', oninput: markDirty });
  const save = async (extra = {}, msg = 'Saved.') => {
    await api('/api/lead/update', { lead_id: l.id, notes: notes.value, ...(job ? {} : { lane: laneSel.value, need: needSel.value, next_at: nextIn.value, referred_by: refIn.value, lost_reason: whyIn.value }), ...extra });
    leadUI.dirty = false; if (extra.stage) leadUI.stage = extra.stage; await loadLeads(); toast(msg);
  };
  const tel = (l.phone || '').replace(/[^\d+]/g, '');
  const names = job ? JOB_STAGE_NAMES : LEAD_STAGE_NAMES;
  const out = [h('p', { class: 'eyebrow', text: `${job ? 'JOB LEAD' : 'PROSPECT'} / ${(names[l.stage] || l.stage).toUpperCase()}${l.dnc ? ' / DO NOT CONTACT' : ''}` }),
    h('h2', { tabindex: -1, text: l.name }),
    h('p', { class: 'muted', text: [l.category || l.trade, l.rating ? `${l.rating}★ from ${l.reviews} Google reviews` : '',l.opportunity?.ready?l.opportunity.label:`Research rank ${l.grade}/100 (${l.tier})`, SOURCE_NAMES[l.source_system] || l.source_system].filter(Boolean).join(' · ') }),
    h('dl', { class: 'lead-facts' }, [['Contact', l.contact_name], ['Phone', l.phone], ['Email', l.email], ['Address', l.address], ['Website', l.website]].filter(([, v]) => v).flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])),
    l.summary ? h('p', { class: 'hint', text: l.summary }) : null,
    fitCard(l),
    h('div', { class: 'row lead-actions' },
      tel && !l.dnc ? h('a', { class: 'button', href: 'tel:' + tel }, 'Call ' + l.phone) : null,
      tel && !l.dnc ? h('a', { class: 'button ghost', href: 'sms:' + tel }, 'Text') : null,
      /^https:\/\//.test(l.source) ? h('a', { class: 'button ghost', href: l.source, target: '_blank', rel: 'noopener noreferrer' }, 'Source ↗') : null,
      l.client_id ? h('button', { type: 'button', class: 'ghost', onclick: () => ownerGo('client', l.client_id) }, 'Open account ↗') : null)];
  if(l.opportunity?.ready){
    const r=l.opportunity.research;
    out.push(h('section',{class:'next-step-card'},h('p',{class:'eyebrow',text:'WHY THIS LEAD'}),h('h3',{text:'Your next step'}),h('p',{text:r.next_step}),h('details',{},h('summary',{text:'Source and facts'}),
      h('p',{class:'muted',text:'Source checked '+r.checked_at+' · Recheck by '+when(r.expires_at)}),
      h('a',{class:'button ghost',href:r.source_url,target:'_blank',rel:'noopener noreferrer',text:'Open primary source ↗'}),
      h('h3',{text:'Verified public facts'}),h('ul',{},r.facts.map(f=>h('li',{},f.text,' ',h('a',{href:f.source_url,target:'_blank',rel:'noopener noreferrer',text:'Source ↗'})))),
      h('p',{text:r.fit_reason}),h('aside',{class:'system-guidance'},h('span',{class:'system-label-inline',text:'STILL TO VERIFY BEFORE A QUOTE OR CLOSE'}),h('ul',{},r.discovery_gaps.map(text=>h('li',{text})))),
      h('p',{class:'muted',text:'Published contact details are not proof of reachability or permission for unrelated marketing. This is not a guaranteed job, bid-ready package or closed sale.'}))));
  }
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
    out.push(h('details',{class:'progress-details'},h('summary',{text:'Optional: full lead checklist'}),qualityCard));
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
    out.push(h('div', { class: 'stage-buttons', role: 'group', 'aria-label': 'Move this lead' }, ['new', 'contacted', 'checked', 'interested', 'lost'].map(s => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(l.stage === s), onclick: action(async () => {
        const next = nextIn.dataset.touched ? nextIn.value : (NEXT_DAYS[s] ? plusDays(NEXT_DAYS[s]) : '');
        if (s === 'lost' && !whyIn.value) whyIn.value = prompt('Why not now? (optional)') || '';
        await save({ stage: s, next_at: next }, 'Moved to ' + LEAD_STAGE_NAMES[s] + (next ? ', next step ' + next : '') + '.'); }) }, LEAD_STAGE_NAMES[s]))),
      h('div', { class: 'lead-grid' }, h('div', {}, ...field(l.stage === 'lost' ? 'Come back on' : 'Next step date', nextIn)), h('div', {}, ...field('Referred by', refIn))),
      l.stage === 'lost' ? field('Why not now', whyIn) : null,
      prospectCloseGuide(l),
      pricing(l, plans, commission));
  }
  out.push(job ? null : h('div', { class: 'lead-grid' }, h('div', {}, ...field('Lane', laneSel)), h('div', {}, ...field('They need', needSel))), ...field('Notes', notes),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost', onclick: action(async () => save()) }, 'Save notes'),
      h('button', { type: 'button', class: 'ghost small danger', onclick: action(async () => { if (!confirm(`Delete ${l.name} from the hub? This cannot be undone.`)) return; await api('/api/lead/delete', { lead_id: l.id }); go({}); toast('Deleted.'); }) }, 'Delete')));
  return h('section', { class: 'lead-detail' }, out);
}

function pricing(l, plans, commission) {
  const groups = ['google', 'site', 'services', 'leads', 'monthly', 'custom'];
  const industryOptions=[...new Map(plans.filter(p=>p.industry).map(p=>[p.industry,p.name.split(' · ')[0]])).entries()];
  const industry=h('select',{'aria-label':'Lead industry'},h('option',{value:''},'Select lead industry'),...industryOptions.map(([id,label])=>h('option',{value:id},label)));
  industry.value=leadUI.priceIndustry||'';
  const shown = plans.filter(p => groups.includes(p.group));
  if (!shown.some(p => p.id === leadUI.plan)) leadUI.plan = (shown.find(p => p.id === (['website', 'both'].includes(l.need) && l.site_status !== 'ok' ? 'package' : 'gfound') && !(p.founding && !p.spots_left)) || shown[0]).id;
  const setupIn = h('input', { type: 'number', min: 0, step: 1, placeholder: '0', 'aria-label': 'Up front, dollars' });
  const monthlyIn = h('input', { type: 'number', min: 0, step: 1, placeholder: '0', 'aria-label': 'Monthly, dollars' });
  const summary = h('p', { class: 'deal-summary', 'aria-live': 'polite' });
  const capacityVerified=h('input',{type:'checkbox'});
  const leadCost=h('input',{type:'number',min:0,step:'0.01','aria-label':'Estimated total variable lead cost',placeholder:'Total cost ($)'});
  const createAcct = h('input', { type: 'checkbox', checked: !l.client_id && l.need !== 'leads' });
  const amounts = () => { const p = plans.find(x => x.id === leadUI.plan); return p.id === 'custom' ? [Math.round((Number(setupIn.value) || 0) * 100), Math.round((Number(monthlyIn.value) || 0) * 100)] : [p.setup * 100, p.monthly * 100]; };
  const update = () => {
    const [s, m] = amounts();
    summary.textContent = `They pay ${[s ? usd(s) + ' total (' + usd(s<12000?s:Math.round(s/2)) + ' upfront)' : '', m ? usd(m) + '/mo' : ''].filter(Boolean).join(' + ') || 'nothing yet'}. Rep cut: ${usd(Math.round(s * commission.setup))} now${m ? ` + ${usd(Math.round(m * commission.monthly))}/mo` : ''}.`;
    custom.hidden = leadUI.plan !== 'custom';
    boxes.querySelectorAll('.price-box').forEach(b => {const p=plans.find(x=>x.id===b.dataset.plan);b.hidden=!!p?.industry&&p.industry!==industry.value;b.setAttribute('aria-checked',String(b.dataset.plan===leadUI.plan));});
  };
  const GROUP = { services:'One-time services',leads:'Lead packages',google: 'Google listing', site: 'Websites', monthly: 'Monthly plans', custom: 'Something else' };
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
    await api('/api/lead/close', { lead_id: l.id, plan: p.id, setup: s / 100, monthly: m / 100, create_account: createAcct.checked, fulfillment_capacity_verified: capacityVerified.checked, lead_cost:leadCost.value });
    leadUI.dirty = false; leadUI.stage = 'closed'; await refresh(); await loadLeads();
    toast(createAcct.checked ? 'Sale closed. Their FlowBuilt account is on Overview.' : 'Sale closed.');
  }) }, '✓ Won — mark closed');
  const reachable=/\d/.test(l.phone||'')||(l.email||'').includes('@');if(!reachable){close.disabled=true;close.title='Add a phone or email first.';}
  const wrap = h('div', { class: 'pricing' }, h('h3', { text: 'What are they paying?' }), h('label',{},'Lead industry',industry), boxes, custom, summary,h('label',{},'Estimated total variable lead-package cost (required for lead packages)',leadCost),
    !reachable?h('p',{class:'hint',text:'Add a phone or email for this customer before marking it won.'}):null,
    h('label',{class:'check'},capacityVerified,'For lead packages: verified quality, source rights, appropriate permission, capacity and written terms; for subscriptions also verify renewal / credit terms'),h('label', { class: 'check' }, createAcct, 'Also create their FlowBuilt account (starts at Prospect)'), close);
  industry.addEventListener('change',()=>{leadUI.priceIndustry=industry.value;const selected=plans.find(p=>p.id===leadUI.plan);if(selected?.industry&&selected.industry!==industry.value)leadUI.plan='custom';update();});
  update();
  return wrap;
}

function callScript(l) {
  const me = 'FlowBuilt team';
  const q = l.quality?.data || {};
  return [
    `PREP: Check the source, named decision-maker, contact basis and do-not-contact status. Missing evidence is a question, never a sales claim.`,
    l.finding && !/not checked|unknown|already works/i.test(l.finding)
      ? `OPEN: "Hi, this is ${me} with FlowBuilt. I help local businesses get more customers and improve their online presence. I was looking at ${l.name} and noticed: ${l.finding.replace(/\.$/, '')}. I have a few ideas that could help with that and bring in more business. I can send you a free scan with the 3 biggest problems I found, or if you'd rather we take care of everything, I can walk you through our packages. Are you the person who handles that?"`
      : `OPEN: "Hi, this is ${me} with FlowBuilt. Is now a suitable time for a short question about how ${l.name} handles new work?"`,
    `IF THEY ARE ALREADY INTERESTED in a website or full service, skip the audit and go straight to the quote.`,
    `FRAME IT: FlowBuilt does three things: get found (websites, Google), get customers (leads, opportunities), get paid (quotes, invoices, pay links). Pitch only the one this business needs.`,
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
  const me = 'FlowBuilt team';
  return `Subject: Website example${l ? ' for ' + l.name : ' from FlowBuilt'}\n\nHi${l?.contact_name ? ' ' + l.contact_name : ''},\n\nHere is a live website example you can explore:\n${WORKING_EXAMPLE}\n\nBefore recommending anything, I would like to understand how you handle new inquiries, quotes and appointments, and what you would like to improve. Are you looking for more customers, easier scheduling, better follow-up, or something else?\n\nIf it looks useful, would you be open to a short walkthrough focused on your business? We can confirm the scope, features and full price together before you decide.\n\n${me}\nFlowBuilt`;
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
  const me = 'FlowBuilt team';
  const q = l.quality?.data || {};
  const focus = l.need === 'leads' ? 'bringing in the right jobs without overloading your schedule' : l.need === 'both' ? 'turning website inquiries into the right booked jobs' : 'making website inquiries, quotes and appointment requests easier to handle';
  const intro = `Hi, this is ${me} with FlowBuilt. Am I speaking with the person who handles the website or customer inquiries for ${l.name}? Is now a good time for a quick question? ${q.confirmed_need ? 'You mentioned: ' + q.confirmed_need + '. Is that still your priority?' : 'Would ' + focus + ' be useful to you, or is something else more important right now?'}`;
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
    h('details',{},h('summary',{text:'After they say yes: build and launch their website'}),
    h('p', { class: 'hint', text: 'Start only after they agree to a website scope. These are your delivery tasks; they do not run automatically. For a lead-only sale, use the agreed lead-service onboarding instead.' }),
    h('ol', {}, delivery.map(([title,prompt,task])=>h('li',{},h('h4',{text:title}),h('p',{},h('b',{text:'SAY / ASK: '}),prompt),h('aside',{class:'system-guidance'},h('b',{text:'YOUR TASK'}),h('p',{text:task})))))),
    copyTextBox('Closing guide', script), exampleShare(l));
}

// "Who it's for" card: why we are calling, what to offer, and a quote they can send in one tap.
function fitCard(l) {
  const d = leadUI.data || {};
  const o = OFFERS[l.fit]; if (!o) return null;
  const me = 'FlowBuilt team';
  const also = (l.fits || '').split(',').filter(Boolean).map(f => FIT_NAMES[f]).filter(Boolean);
  const hi = 'Hi' + (l.contact_name ? ' ' + l.contact_name.split(' ')[0] : '') + ',';
  const quote = l.fit === 'chillpros'
    ? `${hi}\n\nThis is ${me} with Chill Pros, a San Antonio commercial HVAC, refrigeration and kitchen equipment service company (15 years in the field). We keep restaurant and facility equipment running with service calls and maintenance plans.\n\nCould we set up a time to look at the equipment at ${l.name}? You would get a written list of anything that needs attention and a price before any work is done.\n\n${me}\nChill Pros · chillprostx@gmail.com`
    : l.fit === 'job' ? '' :
    `${hi}\n\nThis is ${me} with FlowBuilt in San Antonio. ${l.fit === 'flowfix' ? 'We send local contractors ready-to-call repair jobs in their trade.' : l.fit === 'software' ? 'We add quote requests, online booking and invoices to the website you already have.' : 'We build websites for local service businesses with a quote form and online booking, so customers can reach you even when you miss the call.'}\n\nWhat we would recommend for ${l.name}: ${o.offer}, ${o.price}.${o.link ? ' You can start here: ' + o.link : ' Reply and I will send a written quote.'}${o.starterLink ? '\nNot ready for that? Start smaller: ' + o.starter + ', ' + o.starterLink : ''}\n\nPrices, examples and how it works: https://flowhq-orpin.vercel.app/site\n\n${me}\nFlowBuilt · chillprostx@gmail.com\nReply "no thanks" and I will not follow up.`;
  return h('section', { class: 'fit-card fit-' + l.fit, 'aria-label': 'Who this lead is for' },
    h('p', { class: 'eyebrow', text: 'WHO IT\'S FOR · ' + (FIT_NAMES[l.fit] || FIT_SHORT[l.fit] || l.fit).toUpperCase() }),
    l.finding ? h('h3', { text: 'What we found' }) : null, l.finding ? h('p', { class: 'finding-line', text: l.finding }) : null,
    l.target && d.targetNames?.[l.target]?.[2] ? h('p', { class: 'offer-line' }, h('b', { text: 'Recommended offer: ' }), d.targetNames[l.target][2]) : null,
    gamePlan(l, d),
    roiBox(),
    h('h3', { text: 'How it could help them' }), h('p', { text: l.benefit || '' }),
    h('dl', { class: 'lead-facts' }, h('dt', { text: 'Offer' }), h('dd', { text: `${o.offer} · ${o.price}` }),
      o.starter ? h('dt', { text: 'Easy first yes' }) : null, o.starter ? h('dd', { text: o.starter }) : null,
      also.length ? h('dt', { text: 'Could also use' }) : null, also.length ? h('dd', { text: also.join(' · ') }) : null),
    h('div', { class: 'row' }, o.link ? h('a', { class: 'button', href: o.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open pay link ↗') : null,
      o.starterLink ? h('a', { class: 'button ghost', href: o.starterLink, target: '_blank', rel: 'noopener noreferrer' }, 'Starter link ↗') : null,
      l.email && !l.dnc && quote ? h('a', { class: 'button ghost', href: `mailto:${l.email}?subject=${encodeURIComponent((l.fit === 'chillpros' ? 'Equipment check for ' : 'Quote for ') + l.name)}&body=${encodeURIComponent(quote)}` }, 'Email this quote') : null),
    quote ? h('details', {}, h('summary', { text: 'Ready-to-send quote (copy for text or email)' }), copyTextBox('Quote', quote)) : null,
    l.fit === 'website' || l.fit === 'software' ? h('details', {}, h('summary', { text: 'Website build kit (after they pay)' }), h('ol', { class: 'kit' },
      h('li', { text: 'Send the client intake link from their FlowBuilt account (created when you mark the sale Closed).' }),
      h('li', { text: 'Collect: logo, 5 to 10 photos, list of services with prices or "call for quote", service area, hours, phone and email for alerts.' }),
      h('li', { text: 'Copy the V Performance layout, swap in their name, colors, services and photos. Keep the quote form and booking.' }),
      h('li', { text: 'Send the preview link. Make their changes in one round.' }),
      h('li', { text: 'Connect their domain, test the form and booking alerts, go live, then start the monthly plan.' }))) : null,
    l.fit === 'chillpros' ? h('p', { class: 'muted', text: 'Chill Pros work is quoted and scheduled in the Chill Pros app (Revenue Radar). Log the call here, then create the customer there.' }) : null);
}

// Break-even calculator for the sales call: how many extra jobs pay for FlowBuilt. Example numbers only.
function roiBox() {
  const f = (label, value) => h('label', {}, label, h('input', { type: 'number', inputmode: 'decimal', min: '0', value }));
  const cost = f('FlowBuilt per month ($)', '298'), job = f('Their average job ($)', '350'), keep = f('They keep per job (%)', '50'), extra = f('Extra jobs a month', '5');
  const out = h('p', { class: 'roi-out', 'aria-live': 'polite' });
  const n = el => Math.max(0, Number(el.querySelector('input').value) || 0), usd = x => '$' + Math.round(x).toLocaleString('en-US');
  const calc = () => { const per = n(job) * Math.min(100, n(keep)) / 100; if (!per) { out.textContent = 'Add their average job and margin.'; return; }
    const need = Math.ceil(n(cost) / per), left = n(extra) * per - n(cost);
    out.textContent = `${need} extra job${need === 1 ? '' : 's'} a month covers it. ${n(extra)} extra jobs = ${usd(n(extra) * n(job))} in sales, ${left >= 0 ? usd(left) + ' left over' : usd(-left) + ' short'} after FlowBuilt.`; };
  [cost, job, keep, extra].forEach(x => x.querySelector('input').addEventListener('input', calc)); calc();
  return h('details', { class: 'roi-box' }, h('summary', { text: 'Break-even math (use when they say it costs too much)' }), h('div', { class: 'roi-fields' }, cost, job, keep, extra), out,
    h('small', { class: 'muted', text: 'Their numbers, not ours. FlowBuilt does not promise extra jobs; this shows how many it takes to cover the cost.' }));
}

// Lead bots: small Run now buttons at the top of the Lead Hub. Click one, it runs, shows what it found, then the note clears.
let botBarEl;
function botTop() {
  if (botBarEl) return botBarEl;
  const note = h('span', { class: 'botq-note', role: 'status', 'aria-live': 'polite' });
  let timer;
  const say = (text, stay) => { clearTimeout(timer); note.textContent = text; note.hidden = false; if (!stay) timer = setTimeout(() => { note.hidden = true; }, 9000); };
  const run = (id, label) => h('button', { type: 'button', class: 'small', onclick: async e => {
    const btns = botBarEl.querySelectorAll('button'); btns.forEach(b => b.disabled = true); e.currentTarget.textContent = 'Running…';
    say(`${label} is working. This takes about a minute.`, true);
    try {
      const r = await api('/api/hub/bots', id ? { bot: id } : {});
      const parts = ['permits', 'licenses', 'map', 'sites'].filter(k => r[k]).map(k => k === 'sites' ? `${r.sites.searched || 0} businesses searched, ${r.sites.sites_found || 0} websites found, ${r.sites.found} checked (${r.sites.broken || 0} broken, ${r.sites.outdated || 0} outdated), ${r.sites.contacts || 0} with phone/email` : `${r[k].saved} new ${k === 'map' ? 'map' : k === 'permits' ? 'new-business' : 'license'} leads`);
      const busy = ['licenses', 'map'].flatMap(k => r[k]?.failed || []).filter(f => /busy/.test(f));
      say('Done: ' + (parts.join(' · ') || 'nothing new this time') + '.' + (busy.length ? ' Map servers were busy; try Map businesses again later.' : ''));
      await loadLeads();
    } catch (err) { say('Could not finish: ' + err.message, false); }
    finally { botBarEl.querySelectorAll('button').forEach(b => b.disabled = false); botBarEl.querySelectorAll('[data-label]').forEach(b => b.textContent = b.dataset.label); }
  }, 'data-label': label }, label);
  const more = h('button', { type: 'button', class: 'ghost small', onclick: () => { const open = !box.hidden; box.hidden = open; if (!open) box.open = true; } }, 'Schedule & markets');
  const box = botBox(); box.hidden = true;
  const reps = (state.dash?.reps || []).filter(r => r.active);
  const repSel = h('select', { 'aria-label': 'Salesperson' }, reps.map(r => h('option', { value: r.id, text: r.name })));
  const send = h('button', { type: 'button', class: 'small', disabled: !reps.length, onclick: async () => {
    try { const r = await api('/api/leads/assign', { rep_id: Number(repSel.value), count: 10 }); say(`Sent ${r.sent} best open leads to ${r.to}. They show under My leads.`); await loadLeads(); }
    catch (err) { say('Could not send: ' + err.message); } } }, 'Send 10 best');
  const sendBar = h('div', { class: 'botq' }, h('b', { text: 'Salespeople:' }), reps.length ? repSel : h('span', { class: 'muted small', text: 'No active salesperson yet.' }), send);
  botBarEl = h('div', {}, h('div', { class: 'botq' }, h('b', { text: 'Find leads:' }), run('', 'Run all bots'), run('permits', 'New businesses'), run('licenses', 'New licenses'), run('map', 'Map businesses'), run('sites', 'Find & check websites'), more, note, box), sendBar);
  note.hidden = true;
  return botBarEl;
}

// Game plan + mini audit for one vetted prospect: why them, what to offer, how to reach them, when to follow up.
function gamePlan(l, d) {
  if (l.kind !== 'prospect' || !l.target) return null;
  const T = d.targetNames?.[l.target] || [], offer = T[2] || 'Start with the free Google check, then the Google listing setup ($125).';
  const why = [l.finding, l.target === 'new_business' ? 'New business: owners choose their website and tools in the first months.' : '', /tow|hvac|auto|mechanic|plumb|roof|electric/i.test(`${l.trade} ${l.category} ${l.name}`) ? 'Priority trade: calls are urgent, so a missed call is a lost job.' : ''].filter(Boolean);
  const audit = [
    ['Website', l.site_status === 'broken' ? 'Broken: ' + l.site_finding : l.site_status === 'outdated' ? 'Outdated: ' + l.site_finding : l.site_status === 'none' || !l.website ? 'No website found.' : l.site_status === 'ok' ? 'Works and looks current.' : 'Not checked yet.'],
    ['Reachable by', [l.phone && 'phone ' + l.phone, l.email && 'email ' + l.email].filter(Boolean).join(' · ') || 'No contact yet. Look them up on Google.'],
    ['Google', 'Check their Google profile and reviews before you call (search their name + city).'],
  ];
  const first = l.phone ? `Call ${l.phone} (9-11 AM or 2-4 PM). Open with: "I noticed ${(l.finding || 'a few things on your website').replace(/\.$/, '').replace(/^Their/, 'your')}."` : l.email ? `Email ${l.email} with the matching campaign (Campaigns screen), then call if they open it.` : 'Find a phone number first (Google listing), then call.';
  return h('section', { class: 'game-plan' }, h('h3', { text: `Game plan · vet score ${l.vet_score ?? 0}/100${l.vetted ? ' · vetted' : ''}` }),
    h('ol', {}, h('li', {}, h('b', { text: 'Why them: ' }), why.join(' ') || 'Fits your target trades.'), h('li', {}, h('b', { text: 'Offer: ' }), offer),
      h('li', {}, h('b', { text: 'First contact: ' }), first), h('li', {}, h('b', { text: 'Follow up: ' }), 'Day 3 second touch, day 8 last touch. Mark Contacted after each.'),
      h('li', {}, h('b', { text: 'Close: ' }), 'Send the quote with the pay link. Unsure? Send the free scan, then offer the $25 audit.')),
    h('details', {}, h('summary', { text: 'Mini audit' }), h('table', { class: 'mini-audit' }, audit.map(([k, v]) => h('tr', {}, h('th', { text: k }), h('td', { text: v }))))),
    h('button', { type: 'button', class: 'ghost small', onclick: () => { try { localStorage.setItem('flowhq-deliver-audit', JSON.stringify({ business: l.name, website: l.website || 'none', text: { 0: l.finding || '', 1: audit[0][1], 4: audit[1][1] } })); } catch {} ownerGo('deliver'); } }, 'Start a full $25 audit for them'));
}

// Sales system: who to follow up with today, and the weekly scorecard.
function salesToday() {
  const due = leadUI.due, c = leadUI.card; if (!due && !c) return null;
  const open = r => { leadUI.id = r.id; go({ stage: r.stage, id: r.id, q: '' }); };
  const late = r => r.next_at < due.today;
  const dueList = due ? h('div', { class: 'due-today' }, h('h3', { text: due.rows.length ? `Due today: ${due.rows.length}` : 'Nothing due today' }),
    due.no_date ? h('p', { class: 'hint', text: `${due.no_date} open lead${due.no_date === 1 ? ' has' : 's have'} no next-step date. Open each one and set a date.` }) : null,
    due.rows.length ? h('ol', { class: 'due-list' }, due.rows.map(r => h('li', {}, h('button', { type: 'button', class: 'ghost small', onclick: () => open(r) },
      h('b', { text: r.name }), h('span', { text: ` · ${LEAD_STAGE_NAMES[r.stage] || r.stage} · ${late(r) ? 'overdue since ' + r.next_at : 'today'}${r.contact_name ? ' · ' + r.contact_name : ''}` }))))) : null) : null;
  const k = (label, v, t, good) => h('div', { class: 'lead-stat' + (good ? ' ok' : '') }, h('b', { text: String(v) }), h('span', { text: t === undefined ? label : `${label} (goal ${t})` }));
  const card = c ? h('details', { class: 'hub-tools scorecard' }, h('summary', { text: `This week: ${c.week.won} won · ${c.week.offers} offers · ${c.week.checks} checks · ${c.week.met} met` }),
    h('div', { class: 'lead-stats' },
      k('No next-step date', c.no_date, 0, c.no_date === 0), k('Overdue follow-ups', c.overdue, 0, c.overdue === 0),
      k('Met', c.week.met, c.targets.met, c.week.met >= c.targets.met), k('Checks sent', c.week.checks, c.targets.checks, c.week.checks >= c.targets.checks),
      k('Offers made', c.week.offers, c.targets.offers, c.week.offers >= c.targets.offers), k('Won', c.week.won, c.targets.won, c.week.won >= c.targets.won),
      k('Cash (Square)', usd(c.cash_cents), usd(c.targets.cash_cents), c.cash_cents >= c.targets.cash_cents), k('Referred leads (won)', `${c.referred} (${c.referred_won})`)),
    h('p', { class: 'muted small-print', text: 'Counts are the last 7 days. Few checks: fix the opener or route. Checks but few offers: walk them through it. Offers but few wins: follow up on schedule.' })) : null;
  return h('section', { class: 'sales-today card' }, h('p', { class: 'eyebrow', text: 'FOLLOW-UPS FIRST' }), dueList, card);
}
