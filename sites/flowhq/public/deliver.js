// Delivery (owner): one button per offer. Press it and the app makes the job: the steps (who does what),
// the drafts to paste into Google, the one-page site, and the monthly tasks. You still do the YOU steps.
// Nothing here sends anything to the client or to Google. Server side: lib/jobs.js + lib/playbooks.js.
const delUI = { list: null, job: null, start: null, meta: null };
const WHO = { auto: ['DONE BY APP', 'auto'], you: ['YOU', 'you'], client: ['CLIENT', 'client'] };
const OFFER_BLURB = {
  gcheck: 'Front door. 15 minutes. Makes the report + estimate.',
  gfound: 'Fix their Google profile as a Manager. 3 business days.',
  package: 'Google fix + one-page site from the template. About 1 week.',
  refresh: 'New site up to 5 pages. Opens Website Builder. About 2 weeks.',
  fresh: 'Monthly: posts, photos, review replies, report.',
  care: 'Monthly: site check, form test, small edits.',
};
function deliverPanel() {
  const root = h('div', { id: 'deliver-root', class: 'deliver jobs' }, h('p', { class: 'muted', text: 'Loading delivery…' }));
  (delUI.job ? openJob(delUI.job.id) : loadJobs()).catch(e => toast(e.message, true));
  return root;
}
async function loadJobs() { delUI.list = await api('/api/jobs'); delUI.job = null; drawJobs(); }
async function openJob(id) { const r = await api('/api/jobs/one?id=' + id); delUI.job = r.job; delUI.meta = r; drawJob(); window.scrollTo(0, 0); }
const copyBtn = (text, label = 'Copy') => h('button', { type: 'button', class: 'ghost small', onclick: async () => { try { await navigator.clipboard.writeText(typeof text === 'function' ? text() : text); toast('Copied.'); } catch { toast('Copy failed. Select the text and copy it.', true); } } }, label);
const tag = who => h('span', { class: 'job-who ' + WHO[who][1], text: WHO[who][0] });

function drawJobs() {
  const root = document.getElementById('deliver-root'); if (!root) return;
  const { offers, queue, jobs, founding_left } = delUI.list;
  const startCards = h('div', { class: 'job-offers' }, Object.entries(offers).map(([k, o]) =>
    h('button', { type: 'button', class: 'job-offer', onclick: () => { delUI.start = { offer: k }; drawJobs(); } },
      h('b', { text: o.name }), h('span', { class: 'job-price', text: k === 'gfound' ? `$249 · ${founding_left} founding spot${founding_left === 1 ? '' : 's'} at $149` : o.label }), h('span', { class: 'muted', text: OFFER_BLURB[k] }))));
  root.replaceChildren(
    h('p', { class: 'eyebrow', text: 'DELIVERY' }), h('h1', { class: 'display-title', text: 'One button per offer' }),
    h('p', { class: 'muted', text: 'Press an offer to start a job. The app writes the steps, the Google drafts, the site and the monthly tasks. Steps marked YOU or CLIENT are still done by a person. Nothing is sent for you.' }),
    delUI.start ? startForm() : startCards,
    h('h2', { class: 'job-h', text: `Ready to start (${queue.length})` }),
    queue.length ? h('ul', { class: 'job-list' }, queue.map(it => h('li', {},
      h('div', {}, h('b', { text: it.title }), h('span', { class: 'muted', text: [it.who, when(it.at)].filter(Boolean).join(' · ') })),
      it.offer ? h('button', { type: 'button', class: 'small', onclick: action(async () => {
        if (it.kind === 'lead') { const r = await api('/api/jobs/start', { offer: it.offer, lead_id: it.id }); await openJob(r.job.id); toast('Job started.'); }
        else { delUI.start = { offer: it.offer, payment_id: it.id, email: it.who }; drawJobs(); window.scrollTo(0, 0); }
      }) }, `Start ${offers[it.offer].name}`) : h('span', { class: 'muted', text: 'Old product: deliver by hand' })))) : h('p', { class: 'muted', text: 'Paid Square orders and free Google check requests show up here.' }),
    h('h2', { class: 'job-h', text: `Jobs (${jobs.length})` }),
    jobs.length ? h('ul', { class: 'job-list' }, jobs.map(j => h('li', { class: j.late ? 'late' : j.status !== 'active' ? 'quiet' : '' },
      h('div', {}, h('b', { text: `${j.business} · ${offers[j.offer]?.name || j.offer}` }),
        h('span', { class: 'muted', text: `${j.status === 'active' ? '' : j.status.toUpperCase() + ' · '}${j.done}/${j.total} steps · next: ${j.next}${j.due ? ' · due ' + j.due : ''}${j.late ? ' · LATE' : ''}` })),
      h('button', { type: 'button', class: 'ghost small', onclick: action(() => openJob(j.id)) }, 'Open')))) : h('p', { class: 'muted', text: 'No jobs yet.' }));
}

function startForm() {
  const s = delUI.start, o = delUI.list.offers[s.offer];
  const F = {}; const inp = (k, label, ph, v = '') => { F[k] = h('input', { value: v, placeholder: ph, maxlength: 600 }); return field(label, F[k]); };
  const leadId = h('input', { type: 'number', placeholder: 'Optional: fills the form from the Lead Hub', value: s.lead_id || '' });
  const founding = h('input', { type: 'checkbox' });
  return h('form', { class: 'job-start', onsubmit: action(async () => {
    const info = Object.fromEntries(Object.entries(F).map(([k, el]) => [k, el.value]));
    const r = await api('/api/jobs/start', { offer: s.offer, info, lead_id: Number(leadId.value) || null, payment_id: s.payment_id || null, founding: founding.checked });
    delUI.start = null; await openJob(r.job.id); toast(`${o.name} started.`);
  }) },
    h('h2', { text: `Start: ${o.name} · ${o.label}` }), h('p', { class: 'muted', text: OFFER_BLURB[s.offer] + (s.payment_id ? ' Linked to the paid Square order.' : '') }),
    h('div', { class: 'job-grid' }, ...field('Lead ID', leadId),
      ...inp('business', 'Business name', 'Required unless you use a Lead ID'), ...inp('owner', 'Owner / contact', 'First and last name'),
      ...inp('trade', 'Trade', 'HVAC, plumbing, towing…'), ...inp('city', 'City', 'San Antonio, TX'),
      ...inp('area', 'Service area', 'Cities or areas, comma separated'), ...inp('phone', 'Phone', '(210) …'),
      ...inp('email', 'Email', '', s.email && s.email.includes('@') ? s.email : ''), ...inp('website', 'Website', 'theirsite.com or blank'),
      ...inp('services', 'Services', 'Comma separated: AC repair, installs, maintenance'), ...inp('hours', 'Hours', 'Mon-Fri 8-6, Sat 9-2'),
      ...inp('extras', 'What makes them different', 'Only true facts: family owned, 24/7, bilingual…')),
    s.offer === 'gfound' ? h('label', { class: 'job-check' }, founding, ` Founding price $149 (${delUI.list.founding_left} left; in exchange for case-study permission, never for a review)`) : null,
    h('div', { class: 'row' }, h('button', { type: 'submit' }, `Start ${o.name}`), h('button', { type: 'button', class: 'ghost', onclick: () => { delUI.start = null; drawJobs(); } }, 'Cancel')));
}

function drawJob() {
  const root = document.getElementById('deliver-root'); if (!root) return;
  const j = delUI.job, offers = delUI.meta.offers, o = offers[j.offer];
  const set = async (path, body) => { const r = await api(path, { id: j.id, ...body }); delUI.job = r.job; drawJob(); };
  const stepRow = (s, i, list) => h('li', { class: s.done ? 'done' : '' },
    h('label', {}, h('input', { type: 'checkbox', checked: s.done, disabled: s.who === 'auto', onchange: action(e => set('/api/jobs/step', { list, index: i, done: e.target.checked })) }),
      ' ', tag(s.who), ' ', h('span', { text: s.t }), s.mins ? h('span', { class: 'muted', text: ` · ~${s.mins} min` }) : null, s.due ? h('span', { class: 'muted', text: ` · ${s.due}` }) : null),
    s.how ? h('p', { class: 'muted job-how', text: s.how }) : null);
  const d = j.drafts || {};
  const draftBox = (title, text, note) => h('div', { class: 'job-draft' }, h('div', { class: 'row' }, h('b', { text: title }), copyBtn(text)), note ? h('p', { class: 'muted', text: note }) : null, h('pre', { text }));
  const site = j.extra?.site;
  const sections = [];
  if (j.offer === 'gcheck') {
    const rep = j.extra?.report || {};
    sections.push(h('section', { class: 'job-sec' }, h('h2', { text: 'Check (look at their Google profile on your phone)' }),
      h('div', { class: 'job-checks' }, delUI.meta.checks.map(c => h('div', { class: 'job-q' }, h('span', { text: c.q.replace('trade + city', `${j.info.trade || 'trade'} ${j.info.city || 'city'}`) }),
        h('div', { class: 'row', role: 'group', 'aria-label': c.q }, ['yes', 'no', 'na'].map(v => h('button', { type: 'button', class: 'ghost small', 'aria-pressed': String(j.answers[c.id] === v), onclick: action(() => set('/api/jobs/answers', { answers: { ...j.answers, [c.id]: v } })) }, v === 'na' ? "Can't tell" : v === 'yes' ? 'Yes' : 'No')))))),
      h('div', { class: 'job-draft' }, h('div', { class: 'row' }, h('b', { text: `Report + estimate · score ${rep.score ?? '–'}/100 · recommends ${offers[rep.offer]?.name || '–'}` }), copyBtn(() => delUI.job.extra.report.text, 'Copy report')),
        h('pre', { text: rep.text || 'Answer the questions to build the report.' })),
      rep.offer && j.status === 'active' ? h('button', { type: 'button', onclick: action(async () => { const r = await api('/api/jobs/start', { offer: rep.offer, info: j.info, lead_id: j.lead_id || null }); await api('/api/jobs/status', { id: j.id, status: 'delivered' }); await openJob(r.job.id); toast('Job started. Send the Square link first.'); }) }, `They said yes: start ${offers[rep.offer].name}`) : null));
  }
  sections.push(h('section', { class: 'job-sec' }, h('h2', { text: 'Steps' }), h('ol', { class: 'job-steps' }, j.steps.map((s, i) => stepRow(s, i, 'steps')))));
  if (j.extra?.kickoff?.length) sections.push(h('section', { class: 'job-sec' }, draftBox('Kickoff questions', j.extra.kickoff.map((x, i) => `${i + 1}. ${x}`).join('\n'))));
  if (j.schedule?.length) {
    const months = [...new Set(j.schedule.map(s => s.month))];
    sections.push(h('section', { class: 'job-sec' }, h('div', { class: 'row' }, h('h2', { text: 'Monthly tasks' }), h('button', { type: 'button', class: 'small', onclick: action(() => set('/api/jobs/month', {})) }, '+ Next month')),
      ...months.map(m => h('div', {}, h('h3', { text: m }), h('ol', { class: 'job-steps' }, j.schedule.map((s, i) => s.month === m ? stepRow(s, i, 'schedule') : null)))),
      ...Object.entries(j.extra?.posts || {}).map(([m, posts]) => draftBox(`Posts for ${m}`, posts.map((p, i) => `POST ${i + 1}\n${p}`).join('\n\n'), 'Swap the [brackets] for real details and a real photo before posting.'))));
  }
  if (site || j.info.website) sections.push(h('section', { class: 'job-sec' }, h('div', { class: 'row' }, h('h2', { text: 'Website check' }), h('button', { type: 'button', class: 'ghost small', onclick: action(() => set('/api/jobs/recheck', {})) }, 'Check again')),
    h('p', { text: site ? `${j.info.website}: ${String(site.status).toUpperCase()} · ${site.finding}` : 'Not checked yet.' })));
  if (j.offer === 'fresh') sections.push(h('section', { class: 'job-sec' }, h('div', { class: 'row' }, h('h2', { text: 'Review help' }),
    h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { await set('/api/jobs/ai', {}); toast('Drafts rewritten by AI. Read them before pasting.'); }) }, delUI.meta.ai ? 'Write reply starters with AI' : 'AI reply starters (needs key)')),
    draftBox('Review ask (owner sends to customers)', d.reviewAsk || '', 'Never offer anything for a review, and ask every customer, not only the happy ones.'),
    d.reviewReplies ? draftBox('Review reply starters', `Positive:\n${d.reviewReplies.positive}\n\nNegative:\n${d.reviewReplies.negative}`) : null));
  if (!['gcheck', 'care', 'fresh'].includes(j.offer)) sections.push(h('section', { class: 'job-sec' }, h('div', { class: 'row' }, h('h2', { text: 'Drafts to paste' }),
    h('button', { type: 'button', class: 'ghost small', onclick: action(async () => { await set('/api/jobs/ai', {}); toast('Drafts rewritten by AI. Read them before pasting.'); }) }, delUI.meta.ai ? 'Polish with AI' : 'Polish with AI (needs key)')),
    draftBox('1. Access request (send to the owner)', d.access || ''),
    draftBox(`2. Description (${(d.description || '').length}/750)`, d.description || '', 'No links, prices or promos (Google rule).'),
    draftBox('3. Categories', d.categories || ''),
    draftBox('4. Services', (d.services || []).join('\n')),
    draftBox('5. Photo ask (send to the owner)', d.photoAsk || ''),
    draftBox('6. Posts', (d.posts || []).map((p, i) => `POST ${i + 1}\n${p}`).join('\n\n')),
    draftBox('7. Review ask (owner sends to customers)', d.reviewAsk || '', 'Never offer anything for a review, and ask every customer, not only the happy ones.'),
    d.reviewReplies ? draftBox('8. Review reply starters', `Positive:\n${d.reviewReplies.positive}\n\nNegative:\n${d.reviewReplies.negative}`) : null,
    draftBox('FAQ (put it on their website; Google is phasing out Q&A on Maps)', (d.faq || []).map(([q, a]) => `Q: ${q}\nA: ${a}`).join('\n\n'))));
  if (j.builder_id || j.offer === 'package' || j.offer === 'refresh') sections.push(h('section', { class: 'job-sec' }, h('h2', { text: 'Website' }),
    j.builder_id ? h('div', { class: 'row' },
      j.site_draft_id ? h('a', { class: 'button small', href: '/api/builder/preview?id=' + j.site_draft_id, target: '_blank', rel: 'noopener' }, 'Open the generated page ↗') : null,
      h('button', { type: 'button', class: 'ghost small', onclick: () => { builderUI.id = j.builder_id; delUI.job = null; ownerGo('builder'); } }, 'Open in Website Builder')) :
      h('button', { type: 'button', class: 'small', onclick: action(() => set('/api/jobs/site', {})) }, 'Generate the one-page site')));
  const all = [...j.steps, ...(j.schedule || [])];
  root.replaceChildren(
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'ghost small', onclick: action(loadJobs) }, '← All jobs')),
    h('p', { class: 'eyebrow', text: `${o.name.toUpperCase()} · ${o.label}${j.founding ? ' · FOUNDING $149' : ''}` }),
    h('h1', { class: 'display-title', text: j.business }),
    h('p', { class: 'muted', text: [j.info.owner, j.info.trade, j.info.city, j.info.phone, j.info.email].filter(Boolean).join(' · ') + ` · ${all.filter(s => s.done).length}/${all.length} done · due ${j.due || '–'} · ${j.status}` }),
    h('div', { class: 'row' },
      j.status === 'active' ? (o.monthly ? null : h('button', { type: 'button', onclick: action(async () => { await set('/api/jobs/status', { status: 'delivered' }); toast('Marked delivered. Logged in Activity.'); }) }, 'Mark delivered')) : h('button', { type: 'button', class: 'ghost', onclick: action(() => set('/api/jobs/status', { status: 'active' })) }, 'Reopen'),
      j.status === 'active' ? h('button', { type: 'button', class: 'ghost', onclick: action(() => set('/api/jobs/status', { status: 'paused' })) }, 'Pause') : null,
      h('button', { type: 'button', class: 'ghost', onclick: action(async () => { if (!confirmCancel()) return; await set('/api/jobs/status', { status: 'cancelled' }); await loadJobs(); }) }, 'Cancel job')),
    ...sections);
}
// The owner app avoids browser dialogs; cancel asks for a second tap instead.
let cancelArmed = 0;
function confirmCancel() { if (Date.now() - cancelArmed < 4000) return true; cancelArmed = Date.now(); toast('Tap "Cancel job" again to confirm.'); return false; }
