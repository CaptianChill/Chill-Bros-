// Delivery kit (owner): fill a branded report for each paid service, add screenshots, print or save as PDF.
// Drafts stay in this browser (localStorage). Nothing here is sent anywhere.
const T = (h_, hint, kind = 'text', cols) => ({ h: h_, hint, kind, cols });
const FIXES = ['Problem', 'Why it costs you calls', 'Fix', 'Priority'];
const DELIVER = {
  audit: { name: 'Business Health Audit', price: '$25', days: '2 business hours', 
    steps: ['Open their website on a phone and a laptop; screenshot the home page and anything broken', 'Search their business name and main service + city on Google; screenshot the results and their Google profile', 'Count reviews and stars; read the newest 5', 'Call or tap the phone number and test the contact or quote form', 'Fill the fixes table in priority order', 'Print to PDF and email it with the Launch or Essentials link'],
    sections: [T('Summary', 'Two or three sentences: the biggest thing costing them calls right now, and the first fix.'), T('Website', 'Loads? Works on a phone? Phone number tappable? Quote or booking form? Secure (https)? Copyright year?', 'text+shots'), T('Google Business Profile', 'Shows up for their main service + city? Categories, hours, photos, services, website link.', 'text+shots'), T('Reviews', 'Count, average stars, newest review date, replies to reviews.'), T('Contact test', 'What happened when you called, tapped or filled the form.'), T('Fixes, in order', '', 'rows', FIXES), T('Recommended next step', 'Which plan or service fits, and the price. The $25 counts toward setup within 30 days.')] },
  starter: { name: 'Growth Starter Pack', price: '$99', days: 5,
    steps: ['Do the full Business Health Audit steps', 'Pick their top 3 local competitors (Google search for their service + city)', 'Find 5 commercial account prospects (Lead Hub, map bot or Google)', 'Write the 90-day plan with prices', 'Print to PDF and email'],
    sections: [T('Summary', 'Where the business stands and the 3 moves that matter most.'), T('Website and Google', 'Short version of the audit findings.', 'text+shots'), T('Fixes, in order', '', 'rows', FIXES), T('Competitors', '', 'rows', ['Competitor', 'Website', 'Google stars / reviews', 'What they do better']), T('5 commercial account prospects', '', 'rows', ['Business', 'Contact or main line', 'Why they fit', 'Opening line']), T('Your 90-day growth plan', 'Days 1-30, 31-60, 61-90: what to do and what it costs. The $99 counts toward setup within 30 days.')] },
  competitor: { name: 'Competitor Report', price: '$99', days: 3,
    steps: ['Search their main service + city; note the top 3 competitors in the map results', 'Compare websites, Google profiles, reviews and any posted prices', 'Write what to copy and the top 5 moves'],
    sections: [T('Summary', 'Who they are up against and the biggest gap.'), T('Side by side', '', 'rows', ['Business', 'Website', 'Google stars / reviews', 'Booking or quote online?', 'Stands out for']), T('What to copy', 'What the competitors do that works.', 'text+shots'), T('Top 5 moves, in order', '', 'rows', ['Move', 'Why', 'Cost or effort'])] },
  gbp: { name: 'Google Profile Tune-up', price: '$99', days: 3,
    steps: ['Get manager access to their Google Business Profile (they invite satxnewopenings@gmail.com)', 'Screenshot before', 'Fix categories, services, service area, hours, description, photos, booking link', 'Screenshot after'],
    sections: [T('What we changed', '', 'rows', ['Item', 'Before', 'After']), T('Before and after', 'Screenshots of the profile before and after.', 'shots'), T('Keep it working', 'Post once a week, add photos monthly, reply to every review within 2 days.')] },
  prospects: { name: '5 Commercial Account Prospects', price: '$75', days: 3,
    steps: ['Ask their trade and service area', 'Find businesses that use their service repeatedly (property managers, restaurants, fleets, body shops)', 'Get a main line or decision-maker for each', 'Write why each fits and an opening line'],
    sections: [T('Your 5 prospects', '', 'rows', ['Business', 'Contact or main line', 'Why they fit', 'Opening line']), T('How to reach out', 'Call between 9 and 11 AM. Ask who handles vendors for your service. Offer a first-visit price or a free check.')] },
  fix: { name: 'Website Fix Report', price: '$149 / $299', days: 2,
    steps: ['Screenshot every page before', 'Fix only what was agreed (up to 1 hour, or the Site Rescue scope)', 'Screenshot after and test on a phone'],
    sections: [T('What was fixed', '', 'rows', ['Problem', 'What we did', 'Done']), T('Before and after', 'Screenshots.', 'shots'), T('Still worth fixing', 'Anything outside the paid scope, with a price.')] },
};
const delUI = { tpl: 'audit', lead: null };
const delKey = () => 'flowhq-deliver-' + delUI.tpl;
function deliverPanel() {
  const root = h('div', { id: 'deliver-root', class: 'deliver' });
  drawDeliver(root);
  return root;
}
function loadDraft() { try { return JSON.parse(localStorage.getItem(delKey()) || '{}'); } catch { return {}; } }
function saveDraft(d) { try { localStorage.setItem(delKey(), JSON.stringify(d)); } catch {} }
function drawDeliver(root) {
  const t = DELIVER[delUI.tpl], d = loadDraft();
  d.shots ||= {}; d.rows ||= {}; d.text ||= {};
  const save = () => saveDraft(d);
  const inp = (key, ph) => h('input', { value: d[key] || '', placeholder: ph, oninput: e => { d[key] = e.target.value; save(); paintHead(); } });
  const picker = h('div', { class: 'deliver-pick', role: 'group', 'aria-label': 'Service' }, Object.entries(DELIVER).map(([k, v]) =>
    h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(k === delUI.tpl), onclick: () => { delUI.tpl = k; drawDeliver(root); } }, `${v.name} · ${v.price}`)));
  const leadId = h('input', { type: 'number', placeholder: 'Lead ID (optional)', 'aria-label': 'Lead ID' });
  const fromLead = h('button', { type: 'button', class: 'ghost small', onclick: action(async () => {
    const r = await api('/api/leads?kind=prospect&view=all&id=' + Number(leadId.value)); const l = r.lead; if (!l) throw new Error('No lead with that ID.');
    Object.assign(d, { lead_id: l.id, business: l.name, website: l.website || d.website || '', contact: l.contact_name || d.contact || '' });
    if (l.finding || l.site_finding) d.text[0] = d.text[0] || (l.site_finding || l.finding);
    save(); drawDeliver(root); toast('Filled from the lead.'); }) }, 'Fill from lead');
  const head = h('header', { class: 'rpt-head' });
  const paintHead = () => head.replaceChildren(h('img', { src: '/brand/flowbuilt-lockup.png', alt: 'FlowBuilt', class: 'rpt-logo' }),
    h('div', {}, h('p', { class: 'rpt-kind', text: `${t.name} · ${t.price}` }), h('h1', { text: d.business || 'Business name' }),
      h('p', { text: [d.website, d.contact && 'Prepared for ' + d.contact, 'Prepared by B.M., FlowBuilt', new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })].filter(Boolean).join(' · ') })));
  paintHead();
  const sections = t.sections.map((s, i) => {
    const box = h('section', { class: 'rpt-sec' }, h('h2', { text: s.h }));
    if (s.kind.includes('text')) box.append(h('textarea', { rows: 4, placeholder: s.hint, oninput: e => { d.text[i] = e.target.value; save(); } }, d.text[i] || ''));
    if (s.kind === 'rows') {
      const rows = d.rows[i] ||= [s.cols.map(() => '')];
      const table = h('table', { class: 'rpt-table' });
      const paint = () => table.replaceChildren(h('thead', {}, h('tr', {}, s.cols.map(c => h('th', { text: c })))), h('tbody', {}, rows.map((r, ri) => h('tr', {}, r.map((v, ci) => h('td', {}, h('textarea', { rows: 2, 'aria-label': s.cols[ci], oninput: e => { r[ci] = e.target.value; save(); } }, v)))))));
      paint();
      box.append(table, h('div', { class: 'no-print' }, h('button', { type: 'button', class: 'ghost small', onclick: () => { rows.push(s.cols.map(() => '')); save(); paint(); } }, '+ Row'),
        h('button', { type: 'button', class: 'ghost small', onclick: () => { if (rows.length > 1) rows.pop(); save(); paint(); } }, '− Row')));
    }
    if (s.kind.includes('shots')) {
      const shots = d.shots[i] ||= [];
      const grid = h('div', { class: 'rpt-shots' });
      const paint = () => grid.replaceChildren(...shots.map((src, si) => h('figure', {}, h('img', { src, alt: `${s.h} screenshot ${si + 1}` }),
        h('button', { type: 'button', class: 'ghost small no-print', onclick: () => { shots.splice(si, 1); save(); paint(); } }, 'Remove'))));
      paint();
      box.append(grid, h('label', { class: 'no-print small' }, 'Add screenshots ', h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', multiple: true, onchange: async e => {
        for (const f of e.target.files) { if (f.size > 2500000) { toast('Use screenshots under 2.5 MB.', true); continue; } shots.push(await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); })); }
        save(); paint(); } })));
    }
    return box;
  });
  root.replaceChildren(
    h('div', { class: 'no-print deliver-tools' },
      h('p', { class: 'eyebrow', text: 'DELIVERY KIT' }), h('h1', { class: 'display-title', text: 'Deliver what they paid for' }),
      h('p', { class: 'muted', text: 'Pick the service, fill the report, add screenshots, then Print and choose "Save as PDF". Drafts stay in this browser until you clear them.' }),
      picker,
      h('div', { class: 'deliver-meta' }, ...field('Business name', inp('business', 'Their business name')), ...field('Website', inp('website', 'Their website or none')), ...field('Prepared for', inp('contact', 'Owner or manager name')), h('div', { class: 'deliver-lead' }, leadId, fromLead)),
      h('details', { class: 'deliver-steps', open: true }, h('summary', { text: `How to do it (due in ${typeof t.days === 'number' ? t.days + ' business days' : t.days})` }), h('ol', {}, t.steps.map(s => h('li', { text: s })))),
      h('div', { class: 'deliver-actions' }, h('button', { type: 'button', onclick: () => { document.querySelectorAll('.rpt textarea').forEach(x => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 'px'; }); window.print(); } }, 'Print / Save as PDF'),
        h('button', { type: 'button', class: 'ghost', onclick: action(async () => { const r = await api('/api/deliver/done', { service: `${t.name} (${t.price})`, business: d.business || '', lead_id: d.lead_id || null }); toast(r.lead_id ? 'Logged as delivered on their lead and in Activity.' : 'Logged as delivered in Activity.'); }) }, 'Mark as delivered'),
        h('button', { type: 'button', class: 'ghost', onclick: () => { try { localStorage.removeItem(delKey()); } catch {} drawDeliver(root); toast('Draft cleared.'); } }, 'Start a new one'))),
    h('article', { class: 'rpt' }, head, ...sections,
      h('footer', { class: 'rpt-foot', text: 'FlowBuilt, a dba of Chill Professionals LLC · satxnewopenings@gmail.com · Findings reflect what we saw on the date above. Results vary; FlowBuilt does not guarantee leads, sales or rankings.' })));
}
