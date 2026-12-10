// Campaigns (owner): pick a campaign, see the leads it fits right now, and send. One click per lead opens your email
// with the message filled in; the server can send automatically once an email sender is set up (RESEND_API_KEY).
const WEB = 'flowhq-orpin.vercel.app/site';
const SIG = '\n\nB.M., Founder, FlowBuilt';
const CAMPAIGNS = [
  { id: 'broken', name: 'Broken website rescue', kind: 'email', targets: ['broken_site'], ad: 'D', offer: 'Website small fix $149 · Site Rescue $299',
    steps: [{ subject: 'your website is down', body: 'Hi {first},\n\nI was looking up {business} and noticed {finding} Customers who search for you right now hit that page and call the next company on the list.\n\nI fix sites like this for service businesses. Most are back up within 2 business days, starting at $149. If it needs more, I\'ll tell you the price before I touch anything.\n\nWant me to send you a screenshot of what customers are seeing?' }] },
  { id: 'nosite', name: 'No website? Get found', kind: 'email', targets: ['no_site'], ad: 'A', offer: 'Website Essentials $299 + $99/mo',
    steps: [{ subject: 'quick question about {business}', body: 'Hi {first},\n\nI couldn\'t find a website for {business}, only your listing. When people search for {trade} in your area, most call whoever has a site they can request service from.\n\nI build websites for service businesses with a quote form and a phone alert for every request. Setup is $299 and it\'s $99 a month after that. No contract, and you see a design in your colors before you pay anything.\n\nWorth a 10-minute call this week?' }] },
  { id: 'outdated', name: 'Outdated website audit', kind: 'email', targets: ['outdated_site'], ad: 'D', offer: 'Free website scan → $25 audit → Launch',
    steps: [{ subject: 'something I noticed on your website', body: 'Hi {first},\n\nI took a look at your website and noticed {finding} On a phone, that\'s usually where people give up and call someone else.\n\nWant me to send you the 3 biggest problems I found, free? Just reply "yes" or grab it here: https://flowhq-orpin.vercel.app/site/audit.html#scan\n\nIf you\'d rather I just handle it, I can walk you through our plans instead.' }] },
  { id: 'seeking', name: 'Fill open days (leads)', kind: 'email', targets: ['seeking'], ad: 'C', offer: 'Job leads: 10 for $49 · 20 a month for $89',
    steps: [{ subject: 'saw you\'re looking for more work', body: 'Hi {first},\n\n{noticed}I saw {business} is looking for more customers. I find local job opportunities for {trade} businesses: homes and companies near you that show a recent sign they need your kind of work. Each comes with contact details and a line to open the call.\n\nTry 10 for $49, or get 20 a month (5 every Monday) for $89. They\'re researched opportunities, not guaranteed jobs, and bad contact details are replaced free.\n\nWant a free sample one first?' }] },
  { id: 'newbiz', name: 'New business starter', kind: 'email', targets: ['new_business'], ad: 'A', offer: 'Essentials $299 + digital card $49',
    steps: [{ subject: 'congrats on opening {business}', body: 'Hi {first},\n\n{noticed}Congrats on getting {business} going. The first few months are when people decide who they call, and most look you up online first.\n\nI can get you a professional website with a quote form and phone alerts for $299 setup and $99 a month. A digital business card with a QR code for your truck is $49.\n\nWant me to put together a free design so you can see it first?' }] },
  { id: 'intro', name: 'Contractor intro (website not checked yet)', kind: 'email', targets: ['unchecked'], ad: 'F', offer: 'Free website scan · $25 audit · $99 Starter Pack',
    steps: [{ subject: 'quick question for {business}', body: 'Hi {first},\n\n{noticed}I ran an HVAC company for years, and now I help {trade} businesses get more calls: a website customers can book from, a Google profile that shows up, and local job opportunities in your area.\n\nIf you want to know what\'s costing you calls right now, I\'ll scan your website free and send you the 3 biggest problems: https://flowhq-orpin.vercel.app/site/audit.html#scan\n\nOr just reply and tell me what\'s slowing you down. Happy to help either way.' }] },
];
const FOLLOW = [{ subject: 're: {subject}', body: 'Hi {first}, just making sure this didn\'t get buried. The short version: {short} I can fix it fast at a fixed price. Should I send details, or is now a bad time?' },
  { subject: 'closing the loop', body: 'Hi {first}, I won\'t keep filling your inbox. If {business} ever needs a website, Google profile help or more local work, the prices are all here: ' + WEB + '/pricing.html. Wishing you a busy season.' }];
const POSTS = [
  { id: 'fb', name: 'Facebook groups post', where: 'Local business owner and contractor groups. Read the rules; once a week at most.', text: 'Service business owners: quick free check you can do in 30 seconds.\n\nGoogle your own business name on your phone and tap your website. Does it load? Can you tap your phone number? Is there a way to ask for a quote?\n\nIf any of those is broken, you are losing calls to it. Comment or message me and I\'ll look at yours for free. I ran an HVAC company for years before building FlowBuilt, so I know what a missed call costs.' },
  { id: 'li', name: 'Alignable / LinkedIn post', where: 'Your profile and local business groups.', text: 'I spent about 15 years in the service trades and ran my own HVAC company. When things got slow, I built the tools I wished I\'d had: a website customers can book from, simple quotes and pay links, and a way to find local businesses that need my kind of work.\n\nNow I set the same system up for other service businesses through FlowBuilt. Websites start at $299, and I\'ll scan your website free if you just want to know what\'s costing you calls.\n\nKnow a contractor or shop owner tired of missing calls? I\'d appreciate the intro. I also pay referral partners: ' + WEB + '/partners.html' },
  { id: 'cl', name: 'Craigslist services ad', where: 'Services › Small biz ads, your city.', text: 'Websites for contractors and service businesses, from $299\n\nWebsite with a quote form and instant phone alerts for every request. Hosting included, month to month, no contract. Already have a site that\'s broken or slow? Fixes from $149. Not sure what you need? Get a free website scan showing what\'s costing you calls. Built by a former HVAC business owner. ' + WEB },
  { id: 'nd', name: 'Nextdoor business post', where: 'Your Nextdoor business page.', text: 'Local service business owners: if your website is broken, out of date or doesn\'t exist, I can help this week. Fixes start at $149 and new websites at $299 with a quote form and phone alerts. I\'m a local former HVAC business owner, and I\'ll look at yours for free first. ' + WEB },
  { id: 'partner', name: 'Referral partner email', where: 'Accountants, insurance agents, wrap shops, commercial real estate agents.', text: 'Subject: a referral fee for your service-business clients\n\nYou work with a lot of local service businesses, so I\'ll keep this short. I help contractors, tow companies and shops get a working website, show up on Google and get paid faster. I ran an HVAC company for years, so I speak their language.\n\nWhen a client you send signs up, I pay you $50 to $200 depending on the plan, after their first month clears. You never have to sell anything, just make the introduction.\n\nDetails and sign-up: ' + WEB + '/partners.html' + SIG },
];
const ADS_URL = 'https://claude.ai/artifact/6j3gfdTZ8YAiaJDysiZAui';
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
