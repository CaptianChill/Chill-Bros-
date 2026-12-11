// FlowBuilt one-button delivery: what each offer includes, the steps, and the drafts the app writes for you.
// Pure functions (no database, no network) so they can be tested anywhere.
// Each step says WHO does it: auto = the app already did it, you = the owner, client = the business owner.
// Rules baked in (Dec 2026, see the delivery playbook doc):
// - We work as a Manager on the client's Google profile. Never their password. Owners keep ownership.
// - Verification is done by the owner with Google; we can't do it for them.
// - No review incentives or gating (Google bans "free or discounted goods or services" for reviews).
// - Description: no links, no prices or promos, 750 characters max.
// - Q&A is being phased out on Maps (API shut down Nov 3 2025), so FAQs go on the website instead.

export const OFFERS = {
  gcheck: { name: 'Free Google check', price: 0, label: 'Free', due: 1, mins: 15, monthly: false },
  gfound: { name: 'Get Found on Google', price: 399, founding: 399, foundingSpots: 0, label: '$399', due: 3, mins: 120, monthly: false },
  package: { name: 'Get Found Package', price: 999, label: '$999', due: 7, mins: 300, monthly: false },
  refresh: { name: 'Website Refresh', price: 1499, label: '$1,499', due: 10, mins: 600, monthly: false },
  fresh: { name: 'Keep It Fresh', price: 249, label: '$249/mo', due: 30, mins: 60, monthly: true },
  care: { name: 'Site Care', price: 89, label: '$89/mo', due: 30, mins: 30, monthly: true },
};

// Square product names (lib/square.js) -> offer key.
export const OFFER_FOR_PRODUCT = { 'Get Found on Google': 'gfound', 'Get Found Package': 'package', 'Website Refresh': 'refresh', 'Keep It Fresh': 'fresh', 'Site Care': 'care' };

// Free check questions. weight = how many calls it costs them; fix = which offer fixes it.
export const CHECKS = [
  { id: 'profile', q: 'They have a Google Business Profile', weight: 10, bad: 'No Google profile shows up for your business, so Google has nothing to show people searching nearby.', fix: 'gfound' },
  { id: 'verified', q: 'Profile is claimed / verified (no "Own this business?" link)', weight: 9, bad: 'Your profile is not claimed, so you can\'t control what Google shows and anyone can suggest edits.', fix: 'gfound' },
  { id: 'found', q: `Shows in the top 3 map results for "trade + city"`, weight: 8, bad: 'You don\'t show in the top 3 map results for your main service in your city, where most calls come from.', fix: 'gfound' },
  { id: 'category', q: 'Primary category matches their main service', weight: 7, bad: 'Your main Google category doesn\'t match what you sell, and category is one of the biggest things Google uses to decide who shows up.', fix: 'gfound' },
  { id: 'hours', q: 'Hours listed and correct', weight: 5, bad: 'Your hours are missing or wrong, so Google may show you as closed or skip you for "open now" searches.', fix: 'gfound' },
  { id: 'photos', q: '10+ real photos (not just a logo)', weight: 5, bad: 'Fewer than 10 real photos. Profiles with real job photos look more trusted and get more taps.', fix: 'gfound' },
  { id: 'reviews', q: '20+ reviews', weight: 6, bad: 'Under 20 reviews. Customers compare review counts before they call.', fix: 'gfound' },
  { id: 'replies', q: 'Owner replies to reviews', weight: 3, bad: 'Your reviews have no replies from you, which looks like nobody is home.', fix: 'gfound' },
  { id: 'recent', q: 'Post or new photo in the last 30 days', weight: 3, bad: 'Nothing new in the last 30 days, so your profile looks inactive.', fix: 'fresh' },
  { id: 'site', q: 'Website linked and it works on a phone', weight: 7, bad: 'No working website is linked, so people who want to check you out before calling have nowhere to go.', fix: 'package' },
  { id: 'siteok', q: 'Website looks current (not outdated or broken)', weight: 4, bad: 'Your website looks outdated or has broken parts, which makes people call the next company.', fix: 'refresh' },
  { id: 'phone', q: 'Phone number correct and tappable', weight: 6, bad: 'Your phone number is wrong or hard to tap on a phone, which loses calls directly.', fix: 'gfound' },
];

const money = n => '$' + Number(n).toLocaleString('en-US');
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const list = s => String(s || '').split(/[,\n;]+/).map(x => x.trim()).filter(Boolean);
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Business days (skip Sat/Sun) for "due" dates.
export const addBizDays = (iso, n) => { let d = iso; while (n > 0) { d = addDays(d, 1); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w && w < 6) n--; } return d; };

const S = (who, t, mins = 0, how = '') => ({ who, t, mins, how, done: who === 'auto' });

// ---------- Free check: report + estimate ----------
export function checkReport(info, answers = {}, foundingLeft = 0) {
  const misses = CHECKS.filter(c => answers[c.id] === 'no');
  // If they have no profile at all, the profile-detail checks are the same problem; keep the top 3 distinct.
  const top = (answers.profile === 'no' ? misses.filter(c => ['profile', 'site', 'phone'].includes(c.id)) : misses).sort((a, b) => b.weight - a.weight).slice(0, 3);
  const fixes = new Set(misses.map(c => c.fix));
  let offer = 'gfound';
  if (fixes.has('package') && (fixes.has('gfound') || answers.profile === 'no')) offer = 'package';
  else if (fixes.has('refresh') && !fixes.has('gfound')) offer = 'refresh';
  else if (!fixes.has('gfound') && fixes.has('package')) offer = 'package';
  else if (!misses.length && Object.values(answers).includes('yes')) offer = 'fresh';
  const o = OFFERS[offer];
  const price = offer === 'gfound' && o.foundingSpots > 0 && foundingLeft > 0 ? `${money(o.founding)} (founding price, ${foundingLeft} spot${foundingLeft === 1 ? '' : 's'} left; regular ${money(o.price)})` : offer === 'gfound' ? money(o.price) : o.label;
  const w = ok => CHECKS.filter(c => ok(answers[c.id])).reduce((s, c) => s + c.weight, 0);
  const asked = w(a => a === 'yes' || a === 'no');
  const score = asked ? Math.round(100 * w(a => a === 'yes') / asked) : 0;
  const name = info.business || 'your business';
  const lines = top.length ? top.map((c, i) => `${i + 1}. ${c.bad}`) : ['Nothing big is broken. The next step is keeping it active so you stay ahead of competitors.'];
  const text = [
    `Free Google check for ${name}${info.city ? ' (' + info.city + ')' : ''}`,
    `Google score: ${score}/100 (from what a customer sees on Google today)`,
    '',
    top.length ? 'The 3 things most likely costing you calls:' : 'Result:',
    ...lines,
    '',
    `What I'd fix: ${o.name}, ${price}.`,
    offerScope(offer),
    '',
    'I work as a manager on your Google profile, so you never share your password and you stay the owner. No guarantees on rankings, but these are the things Google says it looks at: relevance, distance and prominence.',
    '',
    `FlowBuilt team · (210) 904-9306 · chillprostx@gmail.com`,
  ].join('\n');
  return { score, top: top.map(c => c.id), offer, price, text };
}

export function offerScope(offer) {
  return {
    gfound: 'Includes: the right categories, services, service area, hours, a written description, 10+ real photos uploaded, your first post, replies to your recent reviews, and a simple way to ask happy customers for reviews. Done in 3 business days after you add me as a manager.',
    package: 'Includes everything in Get Found on Google plus a one-page website built for phones (tap to call, quote form, services, service area, FAQ) linked to your Google profile. About 1 week.',
    refresh: 'A rebuilt website up to 5 pages: new design, phone-first, quote form, service pages, linked to Google. About 2 weeks, two rounds of changes included.',
    fresh: 'Every month: 4 Google posts, new job photos uploaded, review replies within 2 business days, holiday hours, and a short monthly report.',
    care: 'Hosting watch, form test, small text edits (up to 30 minutes a month), domain renewal reminders.',
    gcheck: '',
  }[offer] || '';
}

// ---------- Drafts the app writes (no AI needed; "Polish with AI" can rewrite them) ----------
export function drafts(info) {
  const biz = info.business || '[Business name]', city = info.city || '[City]';
  const trade = /[A-Z]{2}/.test(info.trade || '') ? info.trade : (info.trade || 'service').toLowerCase();
  const a = /^[aeiou]|^HVAC/i.test(trade) ? 'an' : 'a';
  const services = list(info.services).length ? list(info.services) : [`${cap(trade)} repair`, `${cap(trade)} installation`, `${cap(trade)} maintenance`, 'Emergency service', 'Free estimates'];
  const area = list(info.area).length ? list(info.area) : [city];
  const desc = clip(`${biz} is ${a} ${trade} company serving ${area.join(', ')}. We handle ${services.slice(0, 4).join(', ')} for homes and businesses. ` +
    `${info.extras ? info.extras.trim().replace(/\.?$/, '. ') : ''}You get a real person on the phone, a clear quote before any work starts, and a crew that shows up when we say we will. ` +
    `Call or send a request and we'll get back to you fast.`, 750);
  const posts = [
    `Need ${trade} help in ${city}? ${biz} handles ${services[0]} and more. Call us or tap "Request a quote" and we'll get back to you today.`,
    `Job of the week: [describe a real job in 1-2 lines, add the photo]. Thanks to our customer in ${area[0]} for trusting ${biz}.`,
    `Quick tip from ${biz}: [one seasonal ${trade} tip, e.g. what to check before it gets cold/hot]. Questions? Give us a call.`,
    `${biz} now serves ${area.slice(0, 3).join(', ')}. Same-week appointments available. Call or request a quote right from this profile.`,
  ];
  const faq = [
    [`Do you serve ${area[0]}?`, `Yes. We serve ${area.join(', ')}. Call us if you're nearby and not sure.`],
    ['Do you give quotes before starting work?', 'Yes. You get a clear price before any work starts.'],
    [`What ${trade} services do you offer?`, services.join(', ') + '.'],
    ['How fast can you come out?', '[Add their real answer, e.g. same day or next day for most calls.]'],
    ['Are you licensed and insured?', '[Add license number and insurance, only if true.]'],
  ];
  const reviewAsk = `Hi [first name], thanks for choosing ${biz}! If we did a good job, would you leave us a quick Google review? It really helps a local business. [paste their review link from Google: Business Profile > Read reviews > Get more reviews]`;
  const access = `Hi ${info.owner || '[name]'}, to start your Google fix, please add me as a Manager (not owner) on your Google profile. You keep full ownership and never share your password.\n1) Search "${biz}" on Google while signed in, or open business.google.com\n2) Tap the 3 dots > Business Profile settings > People and access\n3) Tap Add, enter chillprostx@gmail.com, choose Manager, tap Invite.\nThat's it. I'll take it from there.`;
  const photoAsk = `Can you text me 10 to 15 real photos? Best ones: your truck/van, you or your crew on a job, before and after shots, your shop or sign. No stock photos, phone pictures are perfect.`;
  const categories = `Primary category: pick the closest match to "${cap(trade)}" in Google's list (e.g. "${cap(trade)} contractor" or "${cap(trade)} service"). Add 2-4 secondary categories only for services they really sell. Check the top 3 competitors' categories for ideas.`;
  return { description: desc, services, area, posts, faq, reviewAsk, access, photoAsk, categories };
}
const cap = s => String(s || '').replace(/\b\w/g, c => c.toUpperCase());

// ---------- One-page website from the FlowBuilt template ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function onePageSite(info, d = drafts(info)) {
  const biz = esc(info.business || 'Business name'), phone = esc(info.phone || '[Add phone]'), tel = String(info.phone || '').replace(/[^\d+]/g, '');
  const color = /^#[0-9a-f]{6}$/i.test(info.color || '') ? info.color : '#1f6feb';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${biz} · ${esc(cap(info.trade || 'Service'))} in ${esc(info.city || '')}</title>
<meta name="description" content="${esc(clip(d.description, 155))}">
<style>
:root{--c:${color};--ink:#14171c;--bg:#fff;--soft:#f3f5f8}
[data-night]{--ink:#eef1f5;--bg:#11151b;--soft:#1b222b}
*{box-sizing:border-box}body{margin:0;font:17px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);background:var(--bg)}
.w{max-width:1040px;margin:auto;padding:0 20px}header{padding:16px 0;display:flex;justify-content:space-between;align-items:center;gap:12px}
.logo{font-weight:800;font-size:20px}.btn{display:inline-block;background:var(--c);color:#fff;padding:14px 22px;border-radius:10px;font-weight:700;text-decoration:none;border:0;font-size:17px;min-height:48px;cursor:pointer}
.ghost{background:transparent;color:var(--ink);border:2px solid currentColor}
.hero{padding:48px 20px 40px}.hero h1{font-size:clamp(30px,6vw,52px);line-height:1.1;margin:0 0 12px}.hero p{font-size:19px;max-width:620px}
section{padding:36px 0}.soft{background:var(--soft)}.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.card{background:var(--bg);border:1px solid #8883;border-radius:12px;padding:18px}h2{font-size:28px;margin:0 0 16px}
details{border-bottom:1px solid #8884;padding:12px 0}summary{font-weight:700;cursor:pointer}
form{display:grid;gap:10px;max-width:520px}label{font-weight:600}input,textarea{font:inherit;padding:12px;border-radius:8px;border:1px solid #8888;background:var(--bg);color:var(--ink)}
.bar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:10px;background:var(--bg);box-shadow:0 -2px 12px #0003}.bar a{flex:1;text-align:center}
footer{padding:30px 0 90px;font-size:14px;opacity:.8}@media(max-width:759px){header .btn:not(.ghost){display:none}}@media(min-width:760px){.bar{display:none}footer{padding-bottom:30px}}
.ok{display:none;font-weight:700}
</style></head><body>
<div class="w"><header><span class="logo">${biz}</span><span><button class="btn ghost" id="night" type="button" aria-label="Switch day or night mode">☾</button> <a class="btn" href="tel:${esc(tel)}">Call ${phone}</a></span></header></div>
<div class="w hero"><h1>${esc(cap(info.trade || 'Service'))} in ${esc(info.city || '[City]')} you can count on</h1>
<p>${esc(d.description.split(/(?<=\.)\s+/).slice(0, 2).join(' '))}</p><a class="btn" href="#quote">Get a quote</a> <a class="btn ghost" href="tel:${esc(tel)}">Call now</a></div>
<section class="soft"><div class="w"><h2>Services</h2><div class="grid">${d.services.map(s => `<div class="card"><b>${esc(s)}</b></div>`).join('')}</div></div></section>
<section><div class="w"><h2>Service area</h2><p>${esc(d.area.join(' · '))}</p>${info.hours ? `<p><b>Hours:</b> ${esc(info.hours)}</p>` : ''}</div></section>
<section class="soft"><div class="w"><h2>Why ${biz}</h2><div class="grid"><div class="card"><b>Clear quotes</b><p>A price before any work starts.</p></div><div class="card"><b>Real people</b><p>You talk to us, not a call center.</p></div><div class="card"><b>Licensed &amp; insured</b><p>[Add license #, only if true]</p></div></div></div></section>
<section><div class="w"><h2>Questions</h2>${d.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
<section class="soft" id="quote"><div class="w"><h2>Request a quote</h2>
<form id="f"><label for="n">Name</label><input id="n" required><label for="p">Phone</label><input id="p" type="tel" required><label for="m">What do you need?</label><textarea id="m" rows="4"></textarea><button class="btn" type="submit">Send request</button><p class="ok" id="ok">Request received. We'll call you back soon.</p></form></div></section>
<div class="w"><footer>© ${new Date().getFullYear()} ${biz} · ${esc(info.city || '')} · ${phone}${info.email ? ' · ' + esc(info.email) : ''}<br>Site by FlowBuilt</footer></div>
<div class="bar"><a class="btn" href="tel:${esc(tel)}">Call</a><a class="btn ghost" href="sms:${esc(tel)}">Text</a><a class="btn ghost" href="#quote">Quote</a></div>
<script>
document.getElementById('f').onsubmit=function(e){e.preventDefault();document.getElementById('ok').style.display='block';this.reset()};
document.getElementById('night').onclick=function(){document.documentElement.toggleAttribute('data-night')};
</script></body></html>`;
}

// ---------- Steps per offer ----------
const GBP_CORE = (d) => [
  S('you', 'Payment received before work (Square link)', 2, 'If it is not in Payments yet, send the Square link for this offer. No work before payment.'),
  S('client', 'Owner adds chillprostx@gmail.com as a Manager on their Google profile', 5, 'Copy the "Access request" text below and send it to them.'),
  S('client', 'If the profile is not verified: owner verifies with Google', 0, 'Google picks the method (often a short video). Only the owner can do it. Work on photos and drafts while you wait.'),
  S('you', 'Screenshot BEFORE: their profile and where they show for "trade + city"', 5),
  S('auto', 'Drafts written: description, services, posts, review ask, photo ask', 0, 'See Drafts below. Tap "Polish with AI" to rewrite them if the AI key is set.'),
  S('you', 'Set primary + secondary categories', 5, d.categories),
  S('you', 'Paste services, service area, hours, phone, website/booking link', 15, 'Service-area businesses: hide the street address (Google rule).'),
  S('you', 'Paste the description (no links, no prices, 750 characters max)', 2),
  S('client', 'Client texts 10-15 real job photos', 0, 'Copy the "Photo ask" text below.'),
  S('you', 'Upload photos (logo, cover, 10+ job photos)', 15),
  S('you', 'Publish the first post', 3),
  S('you', 'Reply to their recent reviews (short, thank them by name, no private details)', 15),
  S('you', 'Give client the review-ask text and their review link / QR (no rewards for reviews)', 5),
  S('you', 'Screenshot AFTER, then send the done report and tap Mark delivered', 10),
  S('auto', 'Keep It Fresh offer reminder set for 14 days after delivery', 0),
];

export function buildJob(offer, info, today, answers) {
  if (!OFFERS[offer]) throw Error('Unknown offer.');
  const d = drafts(info);
  let steps;
  if (offer === 'gcheck') steps = [
    S('you', `Search "${info.trade || 'their trade'} near ${info.city || 'their city'}" on your phone (private tab). Note if they show in the top 3 map results`, 3),
    S('you', 'Open their Google profile and answer the check questions below', 7),
    S(info.website ? 'auto' : 'you', info.website ? 'Website checked automatically' : 'No website given: note "no website" in the check', 0),
    S('auto', 'Report + estimate written (updates as you answer)', 0),
    S('you', 'Send them the report text (they asked for it) with the Square link for the offer it recommends', 3),
    S('you', 'Follow up once in 2 days if no reply. Then stop.', 2),
  ];
  if (offer === 'gfound') steps = GBP_CORE(d);
  if (offer === 'package') steps = [...GBP_CORE(d).slice(0, -2),
    S('auto', 'One-page website generated from the FlowBuilt template (opens in Website Builder)', 0),
    S('you', 'Fill the [placeholders] with their real info; never invent reviews or licenses', 30),
    S('client', 'Client approves the page (two rounds of changes included)', 0),
    S('you', 'Put it live: client\'s domain or a free subdomain; connect the quote form to your alerts', 45, 'Hosting after launch: Site Care $89/mo, or hand them the file.'),
    S('you', 'Link the site on their Google profile; test call, text and form on a phone', 10),
    ...GBP_CORE(d).slice(-2)];
  if (offer === 'refresh') steps = [
    S('you', 'Payment received before work (Square link)', 2),
    S('you', '20-minute kickoff call: services, area, what to keep, what to change, colors, logo', 20, 'Questions are in "Kickoff questions" below.'),
    S('auto', info.website ? 'Old site checked automatically (status below)' : 'No current site given', 0),
    S('you', 'Screenshot every page of the old site (before)', 10),
    S('auto', 'Website Builder project opened with this client\'s info', 0),
    S('you', 'In Website Builder: "Make 3 options" (needs AI key) or start from the template page', 30),
    S('client', 'Client picks one option', 0),
    S('you', 'Build out up to 5 pages, two rounds of changes', 240),
    S('you', 'Launch: point the domain, keep old page addresses working (redirects), test forms', 45),
    S('you', 'Update the website link on their Google profile', 3),
    S('you', 'Send before/after and tap Mark delivered. Offer Site Care $89/mo + Keep It Fresh $249/mo', 10),
  ];
  if (offer === 'fresh' || offer === 'care') steps = [
    S('you', 'Monthly payment set up (Square subscription link) before the first month', 2),
    S('client', offer === 'fresh' ? 'Owner keeps FlowBuilt as Manager on their Google profile' : 'Client gives access to the site and domain account (or we host it)', 0),
    offer === 'fresh' ? S('you', 'Optional: add their Google profile to Metricool so posts can be scheduled ahead', 10, 'Metricool can schedule Google Business Profile posts. Connect it with your manager login.') : S('auto', 'Website checked automatically', 0),
  ];
  const schedule = offer === 'fresh' || offer === 'care' ? monthTasks(offer, info, today, 3) : [];
  const due = OFFERS[offer].monthly ? addDays(today, 30) : addBizDays(today, OFFERS[offer].due);
  const kickoff = offer === 'refresh' ? ['What are the 3 jobs you most want more of?', 'Which cities or areas do you serve?', 'What should a visitor do first: call, text or request a quote?', 'What do you like and hate about the current site?', 'Colors and logo: keep or change?', 'Any real reviews, licenses, years in business we can show?', 'Who gets the form alerts (phone / email)?'] : [];
  return { steps, drafts: d, schedule, due, kickoff, report: offer === 'gcheck' ? checkReport(info, answers || {}) : null };
}

// Monthly tasks for Keep It Fresh / Site Care, `months` months starting today.
const SEASON = { 0: 'New year check-ups', 1: 'Pre-spring maintenance', 2: 'Spring tune-ups', 3: 'Spring rush scheduling', 4: 'Get ready for summer', 5: 'Summer heat', 6: 'Mid-summer service', 7: 'Back-to-school schedules', 8: 'Fall prep', 9: 'Fall tune-ups', 10: 'Before the holidays', 11: 'Winter and holiday hours' };
const HOLIDAY = { 0: 'New Year', 4: 'Memorial Day', 6: 'July 4th', 8: 'Labor Day', 10: 'Thanksgiving', 11: 'Christmas' };
export function monthTasks(offer, info, today, months = 1) {
  const out = [];
  for (let m = 0; m < months; m++) {
    const start = addDays(today, 30 * m), mo = new Date(start + 'T12:00:00Z').getUTCMonth();
    const label = new Date(start + 'T12:00:00Z').toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const T = (who, t, day, mins) => ({ month: label, who, t, due: addDays(start, day), mins, done: false });
    if (offer === 'fresh') out.push(
      T('auto', `4 post drafts ready (theme: ${SEASON[mo]})`, 0, 0),
      T('you', 'Schedule the 4 posts (Metricool or the profile), about one a week', 3, 15),
      T('client', 'Client sends 4+ new job photos', 7, 0),
      T('you', 'Upload the new photos', 10, 10),
      T('you', 'Reply to new reviews (check weekly, within 2 business days)', 14, 10),
      ...(HOLIDAY[mo] || HOLIDAY[(mo + 1) % 12] ? [T('you', `Set holiday hours (${HOLIDAY[mo] || HOLIDAY[(mo + 1) % 12]})`, 5, 3)] : []),
      T('you', 'Send the monthly report: calls, direction requests, website clicks from Performance', 28, 15));
    else out.push(
      T('auto', 'Website up-check (runs when you open this job)', 0, 0),
      T('you', 'Test the quote form and call button on a phone', 7, 5),
      T('you', 'Small text edits the client asked for (up to 30 min)', 14, 30),
      T('you', 'Check domain renewal date and remind the client 30 days before', 21, 3));
  }
  out.forEach(t => { if (t.who === 'auto') t.done = true; });
  return out;
}

export function monthPosts(info, monthIndex) {
  const biz = info.business || '[Business]', trade = /[A-Z]{2}/.test(info.trade || '') ? info.trade : (info.trade || 'service').toLowerCase(), city = info.city || '[City]';
  const theme = SEASON[monthIndex];
  return [
    `${theme}: ${biz} is booking ${trade} appointments in ${city} now. Call or request a quote from this profile.`,
    `Job of the week: [real job + photo]. Thanks to our customer in ${city}!`,
    `Tip from ${biz} for ${theme.toLowerCase()}: [one quick ${trade} tip]. Questions? Call us.`,
    `Why ${city} picks ${biz}: clear quotes, real people on the phone, on-time crews. [Add a short real review quote with the customer's first name, only with permission.]`,
  ];
}
