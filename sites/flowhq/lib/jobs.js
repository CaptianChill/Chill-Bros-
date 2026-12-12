// One-button delivery jobs (owner only). A job = one offer for one business, with its steps, drafts and monthly tasks.
// Start one from a paid order, a free-check request, a lead, or by hand. Nothing here contacts the client or Google:
// it prepares everything and you paste/send it. See lib/playbooks.js for what each offer includes.
import { q, one } from './db.js';
import { checkSites } from './site-check.js';
import { BUILDER_SCHEMA } from './builder.js';
import { OFFERS, OFFER_FOR_PRODUCT, CHECKS, buildJob, checkReport, monthTasks, monthPosts, onePageSite, drafts, addDays } from './playbooks.js';

const JOBS_SCHEMA = `CREATE TABLE IF NOT EXISTS jobs(id serial PRIMARY KEY,offer text NOT NULL,status text NOT NULL DEFAULT 'active',business text NOT NULL,
lead_id integer,payment_id text,founding boolean NOT NULL DEFAULT false,info text NOT NULL DEFAULT '{}',answers text NOT NULL DEFAULT '{}',steps text NOT NULL DEFAULT '[]',
schedule text NOT NULL DEFAULT '[]',drafts text NOT NULL DEFAULT '{}',extra text NOT NULL DEFAULT '{}',builder_id integer,site_draft_id integer,due text,
created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),delivered_at timestamptz);
CREATE INDEX IF NOT EXISTS jobs_status ON jobs(status,offer);`;
let ready;
const ensure = () => (ready ||= (async () => { for (const s of (JOBS_SCHEMA + BUILDER_SCHEMA).split(';').map(x => x.trim()).filter(Boolean)) await q(s); })().catch(e => { ready = null; throw e; }));

const bad = (status, msg) => { throw Object.assign(Error(msg), { status }); };
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const today = () => new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10); // Central time, close enough for due dates
const INFO_KEYS = { business: 160, owner: 120, trade: 60, city: 80, area: 300, phone: 40, email: 160, website: 200, services: 600, hours: 200, extras: 400, color: 7 };
const cleanInfo = (i = {}) => Object.fromEntries(Object.entries(INFO_KEYS).map(([k, n]) => [k, str(i[k], n)]));
const parse = j => ({ ...j, info: JSON.parse(j.info), answers: JSON.parse(j.answers), steps: JSON.parse(j.steps), schedule: JSON.parse(j.schedule), drafts: JSON.parse(j.drafts), extra: JSON.parse(j.extra) });
const get = async id => { const j = await one('SELECT * FROM jobs WHERE id=$1', Number(id)); return j ? parse(j) : bad(404, 'Job not found.'); };
const save = (j, fields) => q(`UPDATE jobs SET ${fields.map((f, i) => `${f}=$${i + 1}`).join(',')},updated_at=now() WHERE id=$${fields.length + 1}`,
  ...fields.map(f => (typeof j[f] === 'object' && j[f] !== null ? JSON.stringify(j[f]) : j[f])), j.id);

async function foundingLeft() {
  const { n } = await one("SELECT count(*)::int n FROM jobs WHERE offer='gfound' AND founding AND status<>'cancelled'");
  return Math.max(0, OFFERS.gfound.foundingSpots - n);
}
async function siteStatus(website) {
  if (!website) return null;
  const host = (() => { try { return new URL(/^https?:\/\//i.test(website) ? website : 'https://' + website).hostname.toLowerCase(); } catch { return ''; } })();
  if (!host || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || /(^|\.)(localhost|local|internal|lan)$/.test(host)) return { status: 'skipped', finding: 'Not a public web address.' };
  const [r] = await checkSites([{ id: 0, website: 'https://' + host }], 1).catch(() => [null]);
  return r ? { status: r.status || '', finding: r.finding || '', checked: new Date().toISOString() } : null;
}
// Free-check answers we can fill from what the lead hub already knows.
const prefill = (lead, site) => {
  const a = {};
  if (lead?.rating != null && lead.reviews != null) a.reviews = Number(lead.reviews) >= 20 ? 'yes' : 'no';
  if (site?.status === 'ok') { a.site = 'yes'; a.siteok = 'yes'; }
  if (site?.status === 'outdated') { a.site = 'yes'; a.siteok = 'no'; }
  if (site?.status === 'broken') a.site = 'no';
  return a;
};

async function builderProject(j, withTemplate) {
  const { id } = await one('INSERT INTO builder_projects(title,client_id,brief) VALUES($1,$2,$3) RETURNING id', `${j.business} (${OFFERS[j.offer].name})`, null, JSON.stringify(j.info));
  const intro = `Client: ${j.business}. Trade: ${j.info.trade || '?'}. City: ${j.info.city || '?'}. Area: ${j.info.area || '?'}. Phone: ${j.info.phone || '?'}. Services: ${j.info.services || '?'}. Hours: ${j.info.hours || '?'}. Notes: ${j.info.extras || ''}`;
  await q('INSERT INTO builder_messages(project_id,role,content) VALUES($1,$2,$3)', id, 'user', `Intake from the ${OFFERS[j.offer].name} job:\n${intro}`);
  let draft = null;
  if (withTemplate) {
    const m = await one('INSERT INTO builder_messages(project_id,role,content) VALUES($1,$2,$3) RETURNING id', id, 'assistant', 'Starter page made from the FlowBuilt one-page template. Fill the [placeholders], then ask me for changes or 3 other options.');
    draft = (await one('INSERT INTO builder_drafts(project_id,message_id,label,html) VALUES($1,$2,$3,$4) RETURNING id', id, m.id, 'FlowBuilt one-page template', onePageSite(j.info, j.drafts))).id;
    await q("UPDATE builder_projects SET stage='refine',picked=$1 WHERE id=$2", draft, id);
  }
  return { builder_id: id, site_draft_id: draft };
}

export async function route(path, method, b, url, { event }) {
  await ensure();
  if (path === '/api/jobs' && method === 'GET') {
    const [jobs, paid, checks] = await Promise.all([
      q("SELECT id,offer,status,business,due,lead_id,payment_id,steps,schedule,created_at,delivered_at FROM jobs WHERE status<>'cancelled' ORDER BY (status='active') DESC, due NULLS LAST, id DESC LIMIT 200"),
      q("SELECT p.id,p.product,p.amount_cents,p.buyer_email,p.note,p.created_at FROM payments p WHERE p.status='COMPLETED' AND NOT EXISTS (SELECT 1 FROM jobs j WHERE j.payment_id=p.id) ORDER BY p.created_at DESC LIMIT 50").catch(() => []),
      q("SELECT l.id,l.name,l.contact_name,l.address,l.created_at FROM leads l WHERE l.source_ref LIKE 'gcheck-%' AND NOT EXISTS (SELECT 1 FROM jobs j WHERE j.lead_id=l.id AND j.offer='gcheck') ORDER BY l.id DESC LIMIT 50"),
    ]);
    const t = today();
    return {
      offers: OFFERS, checks: CHECKS, founding_left: await foundingLeft(), ai: Boolean(process.env.ANTHROPIC_API_KEY),
      queue: [...paid.map(p => ({ kind: 'payment', id: p.id, offer: OFFER_FOR_PRODUCT[p.product] || null, title: `${p.product} · $${(p.amount_cents / 100).toFixed(2)}`, who: p.buyer_email || p.note, at: p.created_at })),
        ...checks.map(l => ({ kind: 'lead', id: l.id, offer: 'gcheck', title: `Free Google check · ${l.name}`, who: [l.contact_name, l.address].filter(Boolean).join(', '), at: l.created_at }))],
      jobs: jobs.map(j => {
        const s = [...JSON.parse(j.steps), ...JSON.parse(j.schedule)];
        const next = JSON.parse(j.schedule).find(x => !x.done) || JSON.parse(j.steps).find(x => !x.done);
        return { id: j.id, offer: j.offer, status: j.status, business: j.business, due: j.due, done: s.filter(x => x.done).length, total: s.length, next: j.status === 'delivered' ? 'delivered' : next ? `${next.who === 'client' ? 'Waiting on client: ' : ''}${next.t}` : 'All steps done', late: j.status === 'active' && j.due && j.due < t };
      }),
    };
  }
  if (path === '/api/jobs/one' && method === 'GET') return { job: await get(url.searchParams.get('id')), offers: OFFERS, checks: CHECKS, ai: Boolean(process.env.ANTHROPIC_API_KEY), founding_left: await foundingLeft() };
  if (path === '/api/jobs/start' && method === 'POST') {
    const offer = OFFERS[b.offer] ? b.offer : bad(400, 'Pick an offer.');
    let info = cleanInfo(b.info), lead = null, pay = null;
    if (b.lead_id) {
      lead = await one('SELECT * FROM leads WHERE id=$1', Number(b.lead_id)) || bad(404, 'No lead with that ID.');
      info = { ...info, business: info.business || lead.name, owner: info.owner || lead.contact_name || '', phone: info.phone || lead.phone || '', email: info.email || lead.email || '', website: info.website || lead.website || '', trade: info.trade || lead.trade || lead.category || '', city: info.city || lead.address || '' };
      if (await one("SELECT 1 FROM jobs WHERE lead_id=$1 AND offer=$2 AND status='active'", lead.id, offer)) bad(409, 'This lead already has an active job for that offer.');
    }
    if (b.payment_id) {
      pay = await one('SELECT * FROM payments WHERE id=$1', str(b.payment_id, 100)) || bad(404, 'Payment not found.');
      if (await one('SELECT 1 FROM jobs WHERE payment_id=$1', pay.id)) bad(409, 'That payment already has a job.');
      info.email ||= pay.buyer_email || '';
    }
    info = cleanInfo(info);
    if (!info.business) bad(400, 'Add the business name.');
    const founding = offer === 'gfound' && Boolean(b.founding);
    if (founding && (await foundingLeft()) < 1) bad(409, 'All 5 founding spots are used. Use the approved $399 retail price.');
    const site = await siteStatus(info.website);
    const answers = offer === 'gcheck' ? prefill(lead, site) : {};
    const t = today(), built = buildJob(offer, info, t, answers);
    if (offer === 'gcheck') built.report = checkReport(info, answers, await foundingLeft());
    const extra = { site, report: built.report, kickoff: built.kickoff, posts: offer === 'fresh' ? Object.fromEntries([0, 1, 2].map(m => { const d = addDays(t, 30 * m); return [d.slice(0, 7), monthPosts(info, new Date(d + 'T12:00:00Z').getUTCMonth())]; })) : {} };
    const j = await one(`INSERT INTO jobs(offer,business,lead_id,payment_id,founding,info,answers,steps,schedule,drafts,extra,due) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      offer, info.business, lead?.id || null, pay?.id || null, founding, JSON.stringify(info), JSON.stringify(answers), JSON.stringify(built.steps), JSON.stringify(built.schedule), JSON.stringify(built.drafts), JSON.stringify(extra), built.due);
    const job = await get(j.id);
    if (offer === 'package' || offer === 'refresh') { Object.assign(job, await builderProject(job, offer === 'package')); await save(job, ['builder_id', 'site_draft_id']); }
    if (pay) job.steps.forEach(s => { if (/^Payment received|^Monthly payment set up/.test(s.t)) s.done = true; });
    await save(job, ['steps']);
    if (lead) await q(`UPDATE leads SET notes=left(notes || $1, 4000), updated_at=now()::text WHERE id=$2`, `\n${t}: started ${OFFERS[offer].name}`, lead.id);
    await event(lead?.client_id || null, 'job_started', `Started: ${OFFERS[offer].name} for ${info.business}`, 0, 'owner');
    return { job: await get(j.id) };
  }
  const job = b && b.id ? await get(b.id) : null;
  if (method === 'POST' && !job) bad(400, 'Job missing.');
  if (path === '/api/jobs/step' && method === 'POST') {
    const listName = b.list === 'schedule' ? 'schedule' : 'steps', i = Number(b.index);
    if (!job[listName][i]) bad(400, 'Step not found.');
    job[listName][i].done = Boolean(b.done); await save(job, [listName]); return { job };
  }
  if (path === '/api/jobs/answers' && method === 'POST') {
    const a = {}; for (const c of CHECKS) if (['yes', 'no', 'na'].includes(b.answers?.[c.id])) a[c.id] = b.answers[c.id];
    job.answers = a; job.extra.report = checkReport(job.info, a, await foundingLeft()); await save(job, ['answers', 'extra']); return { job };
  }
  if (path === '/api/jobs/info' && method === 'POST') {
    job.info = cleanInfo({ ...job.info, ...b.info }); job.business = job.info.business || job.business;
    if (!job.extra.ai) job.drafts = drafts(job.info);
    if (job.offer === 'gcheck') job.extra.report = checkReport(job.info, job.answers, await foundingLeft());
    await save(job, ['info', 'business', 'drafts', 'extra']); return { job };
  }
  if (path === '/api/jobs/month' && method === 'POST') {
    if (!OFFERS[job.offer].monthly) bad(400, 'Only monthly plans have monthly tasks.');
    const last = job.schedule.length ? job.schedule[job.schedule.length - 1].due : today();
    const start = addDays(last.slice(0, 10), 2), next = monthTasks(job.offer, job.info, start, 1);
    job.schedule.push(...next);
    if (job.offer === 'fresh') job.extra.posts = { ...job.extra.posts, [start.slice(0, 7)]: monthPosts(job.info, new Date(start + 'T12:00:00Z').getUTCMonth()) };
    if (job.offer === 'care') job.extra.site = await siteStatus(job.info.website);
    job.due = addDays(start, 30); await save(job, ['schedule', 'extra', 'due']); return { job };
  }
  if (path === '/api/jobs/recheck' && method === 'POST') { job.extra.site = await siteStatus(job.info.website); await save(job, ['extra']); return { job }; }
  if (path === '/api/jobs/ai' && method === 'POST') { job.drafts = await aiDrafts(job); job.extra.ai = new Date().toISOString(); await save(job, ['drafts', 'extra']); return { job }; }
  if (path === '/api/jobs/site' && method === 'POST') {
    if (job.site_draft_id || job.builder_id) bad(409, 'This job already has a Website Builder project.');
    Object.assign(job, await builderProject(job, true)); await save(job, ['builder_id', 'site_draft_id']); return { job };
  }
  if (path === '/api/jobs/status' && method === 'POST') {
    const st = ['active', 'delivered', 'paused', 'cancelled'].includes(b.status) ? b.status : bad(400, 'Bad status.');
    job.status = st; await q('UPDATE jobs SET status=$1,delivered_at=CASE WHEN $1=\'delivered\' THEN now() ELSE delivered_at END,updated_at=now() WHERE id=$2', st, job.id);
    if (st === 'delivered') {
      if (job.lead_id) await q(`UPDATE leads SET notes=left(notes || $1, 4000), updated_at=now()::text WHERE id=$2`, `\n${today()}: delivered ${OFFERS[job.offer].name}`, job.lead_id);
      await event(null, 'delivered', `Delivered: ${OFFERS[job.offer].name} for ${job.business}`, 0, 'owner');
    }
    return { job: await get(job.id) };
  }
  bad(404, 'Action not found.');
}

// "Polish with AI": rewrites the drafts for this business with Claude. Facts only from the job's info.
async function aiDrafts(job) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) bad(503, 'Add ANTHROPIC_API_KEY in Vercel (FlowBuilt project > Settings > Environment Variables) to turn on AI drafts. The template drafts work without it.');
  const base = drafts(job.info);
  const prompt = `Write Google Business Profile content for this local service business. Use ONLY these facts; where a fact is missing write a [placeholder]. Never invent reviews, awards, years, licenses, prices or guarantees.
Facts: ${JSON.stringify(job.info)}
Rules: description max 700 characters, plain sentences, no links, no prices, no promotions, no ALL CAPS, no keyword stuffing. Posts 150-300 characters each, one clear call to action. FAQ answers short and true.
Return ONLY JSON: {"description":"...","services":["..."],"posts":["...","...","...","..."],"faq":[["question","answer"]],"reviewReplies":{"positive":"...","negative":"..."}}`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.FLOWHQ_BUILDER_MODEL || 'claude-sonnet-5-5', max_tokens: 3000, messages: [{ role: 'user', content: prompt }] }), signal: AbortSignal.timeout(90000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) bad(502, 'Claude: ' + (data.error?.message || r.status));
  const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  let out; try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { bad(502, 'AI reply was not usable. Try again.'); }
  const s = (v, n) => str(v, n);
  return { ...base,
    description: s(out.description, 750) || base.description,
    services: Array.isArray(out.services) && out.services.length ? out.services.slice(0, 15).map(x => s(x, 80)) : base.services,
    posts: Array.isArray(out.posts) && out.posts.length ? out.posts.slice(0, 6).map(x => s(x, 1500)) : base.posts,
    faq: Array.isArray(out.faq) && out.faq.length ? out.faq.slice(0, 8).map(p => [s(p?.[0], 200), s(p?.[1], 600)]) : base.faq,
    reviewReplies: out.reviewReplies ? { positive: s(out.reviewReplies.positive, 600), negative: s(out.reviewReplies.negative, 800) } : undefined };
}
