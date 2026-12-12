// Campaigns (owner): pick a campaign, see the leads it fits right now, and send. One click per lead opens your email
// with the message filled in; the server can send automatically once an email sender is set up (RESEND_API_KEY).
const WEB = 'flowhq-orpin.vercel.app/site';
const SIG = '\n\nFlowBuilt team';
const CAMPAIGNS = [
  {
    "id": "google",
    "name": "Google Business Profile optimization",
    "kind": "email",
    "targets": [
      "good_site",
      "seeking"
    ],
    "ad": "google",
    "offer": "Google Business Profile optimization $399",
    "steps": [
      {
        "subject": "A question about {business}",
        "body": "Hi {first},\n\n[Insert one verified observation with source/date, then diagnose the need. Do not send with placeholders.]\n\nIf this matches your priority, FlowBuilt offers Google Business Profile optimization for $399. 50% upfront and 50% on approval of agreed deliverables. No ranking, appointment or revenue guarantee.\n\nWould a short proposal help? https://flowhq-orpin.vercel.app/site/visibility.html\n\nFlowBuilt team\n[Valid business postal address required before sending]\nCommercial message. Reply unsubscribe to stop marketing email."
      }
    ]
  },
  {
    "id": "nosite",
    "name": "Google optimization plus one-page website",
    "kind": "email",
    "targets": [
      "no_site"
    ],
    "ad": "nosite",
    "offer": "Google optimization plus one-page website $999",
    "steps": [
      {
        "subject": "A question about {business}",
        "body": "Hi {first},\n\n[Insert one verified observation with source/date, then diagnose the need. Do not send with placeholders.]\n\nIf this matches your priority, FlowBuilt offers Google optimization plus one-page website for $999. 50% upfront and 50% on approval of agreed deliverables. No ranking, appointment or revenue guarantee.\n\nWould a short proposal help? https://flowhq-orpin.vercel.app/site/websites.html\n\nFlowBuilt team\n[Valid business postal address required before sending]\nCommercial message. Reply unsubscribe to stop marketing email."
      }
    ]
  },
  {
    "id": "refresh",
    "name": "Website refresh or rebrand",
    "kind": "email",
    "targets": [
      "outdated_site",
      "broken_site"
    ],
    "ad": "refresh",
    "offer": "Website refresh or rebrand $1499",
    "steps": [
      {
        "subject": "A question about {business}",
        "body": "Hi {first},\n\n[Insert one verified observation with source/date, then diagnose the need. Do not send with placeholders.]\n\nIf this matches your priority, FlowBuilt offers Website refresh or rebrand for $1499. 50% upfront and 50% on approval of agreed deliverables. No ranking, appointment or revenue guarantee.\n\nWould a short proposal help? https://flowhq-orpin.vercel.app/site/refresh.html\n\nFlowBuilt team\n[Valid business postal address required before sending]\nCommercial message. Reply unsubscribe to stop marketing email."
      }
    ]
  },
  {
    "id": "audit",
    "name": "Detailed business audit",
    "kind": "email",
    "targets": [
      "unchecked"
    ],
    "ad": "audit",
    "offer": "Detailed business audit $49",
    "steps": [
      {
        "subject": "A question about {business}",
        "body": "Hi {first},\n\n[Insert one verified observation with source/date, then diagnose the need. Do not send with placeholders.]\n\nIf this matches your priority, FlowBuilt offers Detailed business audit for $49. 50% upfront and 50% on approval of agreed deliverables. No ranking, appointment or revenue guarantee.\n\nWould a short proposal help? https://flowhq-orpin.vercel.app/site/start.html\n\nFlowBuilt team\n[Valid business postal address required before sending]\nCommercial message. Reply unsubscribe to stop marketing email."
      }
    ]
  }
];
const FOLLOW = [{ subject: 're: {subject}', body: 'Hi {first}, just making sure this didn\'t get buried. The short version: {short} I can fix it fast at a fixed price. Should I send details, or is now a bad time?' },
  { subject: 'closing the loop', body: 'Hi {first}, I won\'t keep filling your inbox. If {business} ever needs a website, Google profile help or more local work, the prices are all here: ' + WEB + '/pricing.html. Wishing you a busy season.' }];
const POSTS = [
  {
    "id": "free-check",
    "name": "Free Google check",
    "where": "Owned profiles or groups allowing offers. Owner review required.",
    "text": "Is your Google business information accurate? FlowBuilt offers a free preliminary Google check. $0. Request yours: https://flowhq-orpin.vercel.app/site/audit.html#check"
  },
  {
    "id": "referral",
    "name": "15% referral reward",
    "where": "Permission-based referral partners.",
    "text": "Refer an eligible one-time service and receive 15% of eligible collected initial fees after full payment and the refund period. Exclusions apply. https://flowhq-orpin.vercel.app/site/partners.html"
  }
];
const ADS_URL = '/site/services.html';
const campUI = { id: null, step: 1, offset: 0, note: '' };
const fill = (tpl, l, extra = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => ({
  first: (l.contact_name || '').split(' ')[0] || 'there', business: l.name, trade: (l.trade || l.category || 'service').replace(/_/g, ' ').toLowerCase(),
  noticed: /^(website unknown|website loads, works)/i.test(l.finding || '') || !l.finding ? '' : 'One thing I noticed while looking you up: ' + l.finding.replace(/^Their website/, 'your website').replace(/^We searched for a website for this business and found none\..*/, 'I couldn\'t find a website for you, only your listing.') + '\n\n',
  finding: (l.finding || '').replace(/^Their website/, 'your website').replace(/^./, c => c.toLowerCase()), short: (l.finding || '').split(/[.;]/)[0] + '.', ...extra })[k] ?? '');
function campaignsPanel() {
  const root = h('div', { id: 'camp-root', class: 'campaigns' });
  campUI.id ? drawCampaign(root) : drawCampaignList(root);
  return root;
}
async function drawCampaignList(root) {
  const stats = await api('/api/campaign/stats').then(r => r.stats).catch(() => []);
  const due = await api('/api/campaign/due').then(r => r.due).catch(() => []);
  const counts = await api('/api/campaign/counts').then(r => r.counts).catch(() => ({}));
  const sent = id => stats.filter(s => s.campaign === id).reduce((a, s) => a + s.n, 0);
  const ready = c => c.targets.reduce((a, t) => a + (counts[t]?.email || 0), 0);
  root.replaceChildren(
    h('p', { class: 'eyebrow', text: 'CAMPAIGNS' }), h('h1', { class: 'display-title', text: 'Pick a campaign. Send it to the right people.' }),
    h('p', { class: 'muted', text: 'Open a campaign to see the 10 businesses that fit it best. No one ready? Press Find 10 and the bots go look.' }),
    due.length ? h('section', { class: 'card camp-due' }, h('h2', { text: 'Follow-ups due' }), h('div', { class: 'camp-grid' }, due.map(x => { const c = CAMPAIGNS.find(k => k.id === x.campaign); return c ? h('button', { type: 'button', class: 'camp-card', onclick: () => { campUI.id = c.id; campUI.step = x.next_step; campUI.offset = 0; drawCampaign(root); } }, h('b', { text: `${x.n} ready for email ${x.next_step}` }), h('span', { text: c.name })) : null; }))) : null,
    h('h2', { text: 'Email campaigns' }),
    h('div', { class: 'camp-grid' }, CAMPAIGNS.map(c => h('button', { type: 'button', class: 'camp-card', onclick: () => { campUI.id = c.id; campUI.step = 1; campUI.offset = 0; campUI.note = ''; drawCampaign(root); } },
      h('b', { text: c.name }), h('span', { text: c.offer }),
      h('span', { class: 'camp-count' }, h('strong', { text: String(ready(c)) }), ' ready to email'), h('small', { text: `${sent(c.id)} sent so far` })))),
    h('h2', { text: 'Posts and partner outreach' }),
    h('div', { class: 'camp-grid' }, POSTS.map(p => h('div', { class: 'camp-card' }, h('b', { text: p.name }), h('small', { text: p.where }),
      h('details', { class: 'camp-peek' }, h('summary', { text: 'Show text' }), h('pre', { class: 'camp-text', text: p.text })),
      h('button', { type: 'button', class: 'small camp-copy', onclick: () => copyText(p.text, 'Post copied. Paste it in.') }, 'Copy text')))),
    h('h2', { text: 'Ads' }),
    h('p', {}, 'Ad images A to F (with day-7 paid ad text) are on the ad canvas: ', h('a', { href: ADS_URL, target: '_blank', rel: 'noopener', text: 'open the ads ↗' }), '. Start paid ads only after one email campaign gets replies.'));
}
const TARGET_LABEL = { unchecked: 'Website not checked', broken_site: 'Broken website', no_site: 'No website', outdated_site: 'Outdated website', seeking: 'Looking for customers', new_business: 'Newly opened' };
function copyText(t, msg) { navigator.clipboard.writeText(t).then(() => toast(msg), () => toast('Copy failed. Select the text and copy it.', true)); }
async function drawCampaign(root) {
  const c = CAMPAIGNS.find(x => x.id === campUI.id);
  root.replaceChildren(h('p', { class: 'muted', text: 'Loading who this goes to…' }));
  const d = await api(`/api/campaign/audience?campaign=${c.id}&step=${campUI.step}&offset=${campUI.offset}&targets=${c.targets.join(',')}`);
  const tpl = campUI.step === 1 ? c.steps[0] : FOLLOW[campUI.step - 2];
  const withEmail = d.rows.filter(l => l.email), phoneOnly = d.rows.filter(l => !l.email && l.phone);
  const msg = l => ({ subject: fill(tpl.subject, l, { subject: fill(c.steps[0].subject, l) }), body: fill(tpl.body, l, { subject: fill(c.steps[0].subject, l) }) + (campUI.step === 3 ? '' : SIG) });
  const mark = async (l, channel) => { await api('/api/campaign/sent', { lead_id: l.id, campaign: c.id, step: campUI.step, channel }); };
  const row = l => {
    const m = msg(l), done = h('span', { class: 'muted small' });
    const mailto = `mailto:${encodeURIComponent(l.email)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body + '\n\n--\nFlowBuilt, a dba of Chill Professionals LLC\n15226 Preston Pass, San Antonio, TX 78247\nReply "stop" and I won\'t email again.')}`;
    return h('div', { class: 'camp-row' },
      h('div', {}, h('b', { text: l.name }), h('small', { text: [l.email, l.phone, TARGET_LABEL[l.target]].filter(Boolean).join(' · ') }), l.finding ? h('small', { class: 'finding-line', text: l.finding }) : null),
      h('div', { class: 'camp-actions' },
        h('a', { class: 'btn small', href: mailto, onclick: () => { setTimeout(() => action(async () => { await mark(l, 'email'); done.textContent = 'Logged as sent ✓'; })(), 400); } }, 'Open email'),
        h('button', { type: 'button', class: 'ghost small', onclick: () => copyText(`Subject: ${m.subject}\n\n${m.body}`, 'Email copied.') }, 'Copy'), done));
  };
  const steps = h('div', { class: 'view-bar', role: 'group', 'aria-label': 'Which email' }, [1, 2, 3].map(s => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(campUI.step === s), onclick: () => { campUI.step = s; campUI.offset = 0; drawCampaign(root); } }, s === 1 ? 'Email 1: first touch' : s === 2 ? 'Email 2: follow-up (3 days)' : 'Email 3: last touch')));
  const auto = d.sender
    ? h('button', { type: 'button', onclick: action(async () => { const items = withEmail.map(l => ({ lead_id: l.id, ...msg(l) })); const r = await api('/api/campaign/send', { campaign: c.id, step: campUI.step, items }); toast(`Sent ${r.sent}.${r.failed.length ? ' ' + r.failed.length + ' failed.' : ''}${r.capped ? ' Daily limit of 40 reached; the rest go tomorrow.' : ''}`); drawCampaign(root); }) }, `Send to all ${withEmail.length} now (${d.daily_cap - d.sent_today} left today)`)
    : h('p', { class: 'note' }, h('b', { text: 'Automatic sending is off. ' }), 'For now, click Open email on each lead: your email app opens with the message filled in, you press send, and FlowBuilt logs it. To let FlowBuilt send for you, connect an email sender after the domain is bought (a Resend account on your domain).');
  const findNote = h('p', { class: 'note', hidden: !campUI.note, text: campUI.note });
  const findBtn = h('button', { type: 'button', class: 'bot-btn', onclick: action(async () => {
    findBtn.disabled = true; findBtn.textContent = 'Looking for businesses… (up to a minute)';
    try { const r = await api('/api/campaign/find', { campaign: c.id, targets: c.targets });
      campUI.note = r.added > 0 ? `Found ${r.added} new businesses that fit. ${r.did.join('. ')}.` : r.did.length ? `${r.did.join('. ')}. No new fits this time. Try again later or another campaign.` : (c.targets.includes('seeking') ? 'These come from businesses posting that they need work. None new right now.' : 'You already have 10 or more ready. Email these first.');
      campUI.offset = 0; } finally { drawCampaign(root); }
  }) }, 'Find 10 best fits');
  const more = campUI.step === 1 && d.total > campUI.offset + 10 ? h('button', { type: 'button', class: 'ghost small', onclick: () => { campUI.offset += 10; drawCampaign(root); } }, `Next 10 (${d.total - campUI.offset - 10} more)`) : null;
  const back = campUI.offset ? h('button', { type: 'button', class: 'ghost small', onclick: () => { campUI.offset = Math.max(0, campUI.offset - 10); drawCampaign(root); } }, 'Previous 10') : null;
  root.replaceChildren(
    h('button', { type: 'button', class: 'ghost small', onclick: () => { campUI.id = null; campUI.note = ''; drawCampaignList(root); } }, '← All campaigns'),
    h('p', { class: 'eyebrow', text: 'CAMPAIGN' }), h('h1', { class: 'display-title', text: c.name }),
    h('p', { class: 'muted', text: `Offer: ${c.offer}. For businesses tagged ${c.targets.map(t => TARGET_LABEL[t]).join(', ')}.` }),
    steps,
    campUI.step === 1 ? h('div', { class: 'find-bar' }, findBtn, h('span', { class: 'muted small', text: d.total ? `${d.total} fit this campaign. Showing ${campUI.offset + 1}–${campUI.offset + d.rows.length}.` : 'No one fits yet. Press Find 10.' })) : null,
    findNote,
    h('h2', { text: campUI.step === 1 ? `${withEmail.length} ready to email` : `${withEmail.length} due for email ${campUI.step}` }),
    withEmail.length ? h('div', { class: 'camp-list' }, withEmail.map(row)) : h('p', { class: 'muted', text: campUI.step === 1 ? 'No one with an email here yet. Press Find 10 best fits.' : 'No follow-ups due yet. They show up 3 days after the last email.' }),
    phoneOnly.length ? h('details', { class: 'deliver-steps' }, h('summary', { text: `${phoneOnly.length} with a phone only: call them` }),
      h('div', { class: 'camp-list' }, phoneOnly.map(l => { const done = h('span', { class: 'muted small' }); return h('div', { class: 'camp-row' }, h('div', {}, h('b', { text: l.name }), h('small', { text: l.phone }), l.finding ? h('small', { class: 'finding-line', text: l.finding }) : null),
        h('div', { class: 'camp-actions' }, h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { await mark(l, 'call'); done.textContent = 'Logged ✓'; }) }, 'Log call'), done)); }))) : null,
    more || back ? h('div', { class: 'find-bar plain' }, back, more) : null,
    auto,
    h('details', { class: 'deliver-steps' }, h('summary', { text: 'See the message' }), h('b', { text: 'Subject: ' + tpl.subject }), h('pre', { class: 'camp-text', text: tpl.body + SIG })),
    h('details', { class: 'deliver-steps' }, h('summary', { text: 'How to run it' }), h('ol', {},
      h('li', { text: 'Send 20 to 40 a day at most, Monday to Friday mornings.' }),
      h('li', { text: 'Call the phone-only businesses with the same opener.' }),
      h('li', { text: 'Anyone who replies: move them to Interested in the Lead Hub and send the quote.' }),
      h('li', { text: 'Anyone who says stop: mark them Do not contact. They never show here again.' }),
      h('li', { text: 'After 3 days, switch to Email 2. After 5 more, Email 3.' }))));
}
