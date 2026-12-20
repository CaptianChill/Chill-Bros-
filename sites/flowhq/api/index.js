import {CURRENT_PLANS} from '../lib/retail.js';
// FlowBuilt web API. Ported from the local review app (desktop/server.mjs) to Vercel + Neon Postgres.
// Every route, permission rule and stage gate matches the local version.
import { licenseBot, mapBot, permitsBot, MARKETS } from '../lib/lead-bots.js';
import { checkSites, findWebsites } from '../lib/site-check.js';
import * as builder from '../lib/builder.js';
import * as jobs from '../lib/jobs.js';
import * as assistant from '../lib/assistant.js';
import * as leadAsk from '../lib/lead-ask.js';
import { productFor, squareSigOk } from '../lib/square.js';
import { randomBytes, randomInt, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { q, one } from '../lib/db.js';
import { FORMS, validateSubmission } from '../lib/intake.js';
import { policyInput, salesPlan, researchBusiness } from '../lib/flowbrain.js';
import { QUALITY_FIELDS, assessLead, cleanQualification } from '../lib/lead-quality.js';
import { assessOpportunity, sanitizeResearch } from '../lib/opportunity-readiness.js';

const hash = x => createHash('sha256').update(x).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const clean = (x, n = 1000) => typeof x === 'string' ? x.trim().slice(0, n) : '';
const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const checked = fn => { try { return fn(); } catch (e) { if (e.status) throw e; fail(400, e.message); } };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STAGES = ['prospect', 'intake', 'review', 'approved', 'onboarding', 'launch_ready'];

async function event(client, kind, subject, attention = 0, audience = 'staff') {
  await q('INSERT INTO events(client_id,kind,subject,attention,audience) VALUES($1,$2,$3,$4,$5)', client, kind, subject, attention, audience);
}
// Who may see activity about a message. Mirrors visibleMessage() so private subjects never leak.
async function messageAudience(m) {
  const sender = (await one('SELECT role FROM users WHERE id=$1', m.sender_id))?.role;
  if (sender === 'client') return m.target === 'owner' ? 'owner_client' : 'all';
  if (m.target === 'client') return 'all';
  if (m.target === 'rep' || sender === 'rep') return 'staff';
  return 'owner';
}
// all: everyone on the account · staff: owner + salesperson · owner_client: owner + client · owner: owner only
const AUDIENCE = { owner: ['all', 'staff', 'owner_client', 'owner'], rep: ['all', 'staff'], client: ['all', 'owner_client'] };
const hashPassword = password => { const salt = randomBytes(16).toString('hex'); return { salt, digest: scryptSync(password, salt, 64).toString('hex') }; };
const goodPassword = p => typeof p === 'string' && p.length >= 12 && p.length <= 128;
async function canClient(user, id) {
  if (user.role === 'owner') return true;
  if (user.role === 'client') return user.client_id === id;
  return Boolean(await one('SELECT id FROM clients WHERE id=$1 AND rep_id=$2', id, user.id));
}
async function requireClient(user, id) {
  if (!Number.isSafeInteger(id) || !(await canClient(user, id))) fail(404, 'Account not found.');
  return (await one('SELECT * FROM clients WHERE id=$1', id)) || fail(404, 'Account not found.');
}
async function visibleMessage(user, m) {
  if (user.role === 'owner') return true;
  return (await canClient(user, m.client_id)) && (m.sender_id === user.id || m.target === user.role || (user.role === 'rep' && m.target === 'client'));
}
// Booking and sale alerts: a push to the owner's phone (ntfy app). The message names the business and sometimes the buyer's email,
// so the topic name is a secret: it lives only in the FLOWHQ_ALERT_TOPIC env var, never in this (public) code. Never blocks the booking.
const ALERT_TOPIC = process.env.FLOWHQ_ALERT_TOPIC || '';
async function alertOwner(message, title = 'New FlowBuilt booking') {
  if (!ALERT_TOPIC) { console.error('[booking-alert] FLOWHQ_ALERT_TOPIC is not set; phone alert skipped'); return; }
  try {
    await fetch('https://ntfy.sh/' + ALERT_TOPIC, { method: 'POST', body: message,
      headers: { Title: title, Tags: 'bell', Priority: 'high', Click: 'https://flowhq-orpin.vercel.app/' },
      signal: AbortSignal.timeout(4000) });
  } catch (e) { console.error('[booking-alert]', e?.message || e); }
}
const owner = user => { if (user.role !== 'owner') fail(403, 'Owner access required.'); };

async function createUser(email, name, password, role, client) {
  email = clean(email, 160).toLowerCase(); name = clean(name, 120);
  if (!EMAIL.test(email) || !name || typeof password !== 'string' || password.length < 12 || password.length > 128)
    fail(400, 'Enter a name, valid email and password of 12 to 128 characters.');
  if (await one('SELECT id FROM users WHERE email=$1', email)) fail(409, 'That email already has an account.');
  const { salt, digest } = hashPassword(password);
  const { id } = await one('INSERT INTO users(email,name,salt,password_hash,role,client_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', email, name, salt, digest, role, client);
  await q('INSERT INTO preferences(user_id) VALUES($1)', id);
  return id;
}
async function session(res, id) {
  const token = secret();
  await q('INSERT INTO sessions VALUES($1,$2,$3)', hash(token), id, Date.now() + 8 * 3600000);
  res.setHeader('Set-Cookie', `flowhq_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`);
}


// Independent client session: never replace the master workspace cookie.
async function mmhmSession(res,id) {
  const token=secret();
  await q('INSERT INTO sessions VALUES($1,$2,$3)',hash('mmhm:'+token),id,Date.now()+8*3600000);
  res.setHeader('Set-Cookie', 'mmhm_session='+token+'; HttpOnly; Secure; SameSite=Strict; Path=/api/mmhm; Max-Age=28800');
}

// ---------- Lead finder (owner only) ----------
const LANES = ['no_site', 'leads', 'hot', 'research'];
const NEEDS = ['website', 'leads', 'both'];
const LEAD_STAGES = ['new', 'contacted', 'checked', 'interested', 'closed', 'lost', 'archived'];
// Sales system (Dec 2026): every open lead carries a next-step date. Defaults when a stage changes without one.
const OPEN_STAGES = ['contacted', 'checked', 'interested'];
const NEXT_DAYS = { contacted: 1, checked: 2, interested: 2, lost: 60 };
const ctToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const plusDays = n => { const d = new Date(ctToday() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const cleanDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null;
const nextFor = (stage, given) => cleanDate(given) || (NEXT_DAYS[stage] ? plusDays(NEXT_DAYS[stage]) : null);
const logMove = (id, from, to) => from === to ? null : q('INSERT INTO lead_moves(lead_id,from_stage,to_stage) VALUES($1,$2,$3)', id, from || '', to);
// Prices in whole dollars. Rep commission: 20% of setup or one-time, 15% of monthly (first 12 months).
// Older offers (before Dec 7, 2026). Kept so past sales still show their plan name; hidden from the sale picker.
const OLD_PLANS = [
  { id: 'software', group: 'website', name: 'Software', setup: 0, monthly: 59, note: 'The FlowBuilt app only. For a business that already has a site. Regular $79/mo.' },
  { id: 'essentials', group: 'website', name: 'Website Essentials', setup: 299, monthly: 99, note: 'Website, quote form, phone alerts. No owner screen. Regular $499 + $129/mo.' },
  { id: 'launch', group: 'website', name: 'Launch', setup: 399, monthly: 199, note: 'Website plus owner screen: quotes, booking, invoices, pay links. Regular $699 + $249/mo.' },
  { id: 'growth', group: 'website', name: 'Growth', setup: 799, monthly: 397, note: 'Launch plus done-for-you quote follow-up, review requests, monthly report and 10 job leads a month. Regular $1,499 + $597/mo.' },
  { id: 'dominate', group: 'website', name: 'Dominate', setup: 1499, monthly: 997, note: 'Growth plus managed ads (ad spend paid by the client) and 40 job leads a month. Regular $2,499 + $1,497/mo.' },
  { id: 'audit', group: 'website', name: 'Business Audit', setup: 25, monthly: 0, note: 'Credited toward setup if they buy within 30 days. Regular $49.' },
  { id: 'starter', group: 'services', name: 'Growth Starter Pack', setup: 99, monthly: 0, note: 'Audit, competitor report, 5 commercial prospects, growth plan. Credited toward setup within 30 days.' },
  { id: 'svc_gbp', group: 'services', name: 'Google profile tune-up', setup: 99, monthly: 0, note: 'One-time, 3 business days.' },
  { id: 'svc_competitor', group: 'services', name: 'Competitor report', setup: 99, monthly: 0, note: 'One-time, 3 business days.' },
  { id: 'svc_prospects', group: 'services', name: '5 commercial prospects', setup: 75, monthly: 0, note: 'One-time, 3 business days.' },
  { id: 'svc_fix', group: 'services', name: 'Website small fix', setup: 149, monthly: 0, note: 'Up to 1 hour.' },
  { id: 'svc_landing', group: 'services', name: 'Landing page', setup: 199, monthly: 0, note: '12 months hosting included.' },
  { id: 'svc_card', group: 'services', name: 'Digital business card', setup: 49, monthly: 0, note: 'With QR code.' },
  { id: 'svc_brand', group: 'services', name: 'Branding starter kit', setup: 149, monthly: 0, note: 'Logo cleanup, colors, fonts, brand sheet.' },
  { id: 'rescue', group: 'services', name: 'Site Rescue', setup: 299, monthly: 0, note: 'Fix a broken, slow or hacked site.' },
  { id: 'fix_free', group: 'leads', name: 'Fix List · free lead', setup: 0, monthly: 0, note: 'One free lead to prove the quality.' },
  { id: 'fix_pack', group: 'leads', name: 'Leads · 10-lead pack', setup: 49, monthly: 0, note: 'One time, 10 vetted leads within 2 business days. Regular $79.' },
  { id: 'fix_founding', group: 'leads', name: 'Leads Monthly · founding', setup: 0, monthly: 89, founding: 10, note: 'Regular $129/mo. 20 leads a month, 5 every Monday. First 10.' },
  { id: 'leads_pro_founding', group: 'leads', name: 'Leads Pro · founding', setup: 0, monthly: 149, founding: 10, note: 'Regular $199/mo. 40 leads a month, 10 every Monday. First 10.' },
  { id: 'leads_pro', group: 'leads', name: 'Leads Pro', setup: 0, monthly: 199, note: '40 leads a month, 10 every Monday, max 3 buyers per lead.' },
  { id: 'fix_monthly', group: 'leads', name: 'Leads Monthly', setup: 0, monthly: 129, note: '20 leads a month, 5 every Monday, max 3 buyers per lead.' },
];
const PLANS = [...CURRENT_PLANS, ...OLD_PLANS.filter(p=>!CURRENT_PLANS.some(c=>c.id===p.id)).map(p => ({ ...p, group: 'retired' })),
  { id: 'custom', group: 'custom', name: 'Custom price', setup: null, monthly: null, note: 'Enter what they actually agreed to pay.' },
];
const money = n => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const dollarsToCents = x => { const n = Number(x); if (!Number.isFinite(n) || n < 0 || n > 100000) fail(400, 'Enter a price between $0 and $100,000.'); return Math.round(n * 100); };
const JOB_STAGES = ['available', 'assigned', 'sent', 'won', 'dead'];
const TEXT_FIELDS = { name: 160, trade: 80, phone: 40, address: 200, notes: 4000, source: 200, category: 80, email: 160, website: 200, contact_name: 120, score: 20, summary: 2000 };
function leadFields(b, current = {}) {
  const out = {};
  for (const [k, n] of Object.entries(TEXT_FIELDS)) out[k] = b[k] === undefined ? (current[k] ?? '') : clean(String(b[k] ?? ''), n);
  out.kind = current.kind || (b.kind === 'job' ? 'job' : 'prospect');
  out.lane = b.lane === undefined ? (current.lane || 'no_site') : b.lane;
  out.need = b.need === undefined ? (current.need || 'website') : b.need;
  if (!LANES.includes(out.lane)) fail(400, 'Choose a lane.');
  if (!NEEDS.includes(out.need)) fail(400, 'Choose what they need.');
  out.rating = b.rating === undefined ? (current.rating ?? null) : (b.rating === '' || b.rating === null ? null : Number(b.rating));
  if (out.rating !== null && !(out.rating >= 0 && out.rating <= 5)) fail(400, 'Rating must be 0 to 5.');
  out.reviews = b.reviews === undefined ? (current.reviews || 0) : Math.max(0, Math.min(100000, parseInt(b.reviews, 10) || 0));
  if (!out.name) fail(400, 'Enter the business name.');
  return out;
}
const REACH = "((phone<>'' OR email<>'') AND dnc=0 AND tier NOT IN('blocked','dupe'))";
const FITS = ['website','software','flowfix','chillpros','job'];
const COLS = 'name,trade,phone,address,notes,source,category,email,website,contact_name,score,summary,kind,lane,need,rating,reviews';
const decoratedLead=l=>{const row={...l,dnc:l.dnc||l.tier==='blocked'?1:0};return {...row,quality:assessLead(row),opportunity:assessOpportunity(row)};};
const researchUntil=op=>op.ready?new Date(Math.min(Date.parse(op.research.expires_at),Date.parse(op.research.checked_at+'T00:00:00Z')+8*86400000)).toISOString():null;
const colVals = f => COLS.split(',').map(c => f[c]);
async function hubMeta() {
  const [counts, totals, founding, customers, version] = await Promise.all([
    q(`SELECT kind,lane,stage,source_system,category,fit,(tier='solid' AND complete=1) posted,(research_ready=1 AND research_valid_until>now() AND tier NOT IN('blocked','dupe')) researched,${REACH} reach,(created_at::timestamptz > now()-interval '48 hours') fresh,(vetted=1) vetted,count(*)::int n FROM leads GROUP BY 1,2,3,4,5,6,7,8,9,10,11`),
    one("SELECT count(*)::int customers,coalesce(sum(monthly_cents),0)::int mrr,coalesce(sum(setup_cents),0)::int upfront FROM leads WHERE kind='prospect' AND stage='closed'"),
    q("SELECT plan,count(*)::int n FROM leads WHERE stage='closed' GROUP BY 1"),
    q("SELECT l.id,l.name,l.client_id,l.plan,l.setup_cents,l.monthly_cents,l.closed_at,(SELECT count(*)::int FROM leads j WHERE j.kind='job' AND j.assigned_client=l.client_id AND l.client_id IS NOT NULL) leads_assigned FROM leads l WHERE l.kind='prospect' AND l.stage='closed' ORDER BY l.closed_at,l.id"),
    one("SELECT count(*)||':'||coalesce(max(updated_at),'')||':'||coalesce(max(graded_at),'')||':'||floor(extract(epoch from now())/60) v FROM leads")]);
  const bot = await one("SELECT bot,detail,created_at FROM bot_runs WHERE bot='grader' ORDER BY id DESC LIMIT 1");
  const targets = await q(`SELECT target,count(*)::int n,count(*) FILTER (WHERE ${REACH})::int reach FROM leads WHERE kind='prospect' AND target<>'' AND stage NOT IN ('closed','lost','archived') GROUP BY 1`);
  const used = id => founding.find(f => f.plan === id)?.n || 0;
  return { targets, targetNames: TARGETS, counts, totals, customers, bot, qualityFields: QUALITY_FIELDS, version: version.v, plans: PLANS.map(p => p.founding ? { ...p, spots_left: Math.max(0, p.founding - used(p.id)) } : p), commission: { setup: 0.2, monthly: 0.15 } };
}
async function leadList(params) {
  const where = ['kind=$1'], vals = [params.get('kind') === 'job' ? 'job' : 'prospect'];
  const add = (sql, v) => { vals.push(v); where.push(sql.replace('?', '$' + vals.length)); };
  if (LANES.includes(params.get('lane'))) add('lane=?', params.get('lane'));
  if ([...LEAD_STAGES, ...JOB_STAGES].includes(params.get('stage'))) add('stage=?', params.get('stage'));
  if (params.get('source')) add('source_system=?', clean(params.get('source'), 40));
  if (params.get('category')) add('category=?', clean(params.get('category'), 80));
  if (FITS.includes(params.get('fit'))) add('fit=?', params.get('fit'));
  if (TARGETS[params.get('target')]) add('target=?', params.get('target'));
  const view = params.get('view') || 'ready';
  if (view === 'vetted') where.push('vetted=1');
  else if (view === 'verified') where.push("research_ready=1 AND research_valid_until>now() AND tier NOT IN('blocked','dupe')");
  else if (view === 'ready') where.push(REACH);
  else if (view === 'new') where.push(REACH, "created_at::timestamptz > now()-interval '48 hours'");
  else if (view === 'posted') { add("tier=?", 'solid'); where.push('complete=1'); }
  const term = clean(params.get('q') || '', 80);
  if (term) add("(name ILIKE ? OR phone ILIKE $X OR category ILIKE $X OR trade ILIKE $X OR address ILIKE $X)".replaceAll('$X', '$' + (vals.length + 1)), '%' + term + '%');
  const offset = Math.max(0, Math.min(100000, parseInt(params.get('offset'), 10) || 0));
  const w = where.join(' AND ');
  const [rows, { n }] = await Promise.all([
    q(`SELECT * FROM leads WHERE ${w} ORDER BY dnc, vet_score DESC, target_score DESC, (lane='hot') DESC, (tier='solid') DESC, (email<>'' AND phone<>'') DESC, grade DESC, reviews DESC, id DESC LIMIT 100 OFFSET ${offset}`, ...vals),
    one(`SELECT count(*)::int n FROM leads WHERE ${w}`, ...vals)]);
  return { rows: rows.map(decoratedLead), total: n, offset };
}

// ---------- Lead bot: grades every lead so only solid ones are posted ----------
const PRIORITY = "('HVAC','Refrigeration','Cooking equipment','Auto')";
// Buyer fit (owner priority 2026-12-04): 1) weak or missing website = fastest sale, 2) real website = sell leads,
// 3) both. Businesses showing they are actively looking jump the line. Revenue Radar rows are Chill Pros service
// prospects (restaurants, clinics), not FlowBuilt buyers, so they sink; placeholder emails sink too.
const WEAK_SITE = "(wixsite\\.com|business\\.site|facebook\\.com|fb\\.com|godaddysites\\.com|square\\.site|weebly\\.com|sites\\.google\\.com|linktr\\.ee|surroundwebdesign\\.com|nextdoor\\.com|yelp\\.com|instagram\\.com|carrd\\.co|squarespace\\.com|wordpress\\.com|webnode)";
const ACTIVE = "(asks? for work|looking for (work|customers|clients|a website|leads)|new (clients|customers)|openings|request(s|ing)? (an )?estimates?|inbox has problems|text (us|me|because)|now hiring|grand opening|just opened|newly opened|need(s)? (a )?(new )?website|website (help|designer)|limited (mechanic )?capacity|more (jobs|customers|work))";

// Who each lead is for (owner request 2026-12-05). One primary fit, any other offers that could also help,
// and a plain-English "how it could help them" line. Wording stays conditional: it is a reason to call, not a claim.
const CONTRACTOR = "(hvac|refrigerat|plumb|electric|pest|clean|sign|low.voltage|security|hood|ice.machine|lawn|pressure|fence|tree|roof|mechanic|detail|tint|appliance|landscap|paint|handyman|construction|garage|pool|repair|remodel|concrete|moving|junk)";
const FIT_SQL = `
WITH s AS (
  SELECT id, kind, lane, source_system,
    (lane='leads' OR (coalesce(website,'')<>'' AND website !~* '${WEAK_SITE}')) AS has_site,
    (coalesce(website,'')<>'' AND website ~* '${WEAK_SITE}') AS weak_site,
    (source_system='leadbiz_buyers' OR (coalesce(trade,'')||' '||coalesce(category,'')) ~* '${CONTRACTOR}') AS contractor,
    coalesce(summary,'') ~* 'national/regional brand' AS chain,
    CASE lower(coalesce(trade,'')) WHEN 'hvac_r' THEN 'HVAC' WHEN 'hvac_refrigeration' THEN 'HVAC and refrigeration' WHEN 'hvac' THEN 'HVAC'
      ELSE replace(CASE WHEN coalesce(trade,'') IN ('','multiple','Other trades') THEN lower(coalesce(nullif(nullif(category,'Other trades'),''),'service')) ELSE lower(replace(trade,'_',' ')) END,'hvac','HVAC') END AS what
  FROM leads),
x AS (
  SELECT s.*, CASE WHEN kind='job' THEN 'job' WHEN source_system='revenue_radar' THEN 'chillpros'
    WHEN has_site AND source_system='leadbiz_buyers' THEN 'flowfix' WHEN has_site THEN 'software' ELSE 'website' END AS f
  FROM s),
y AS (SELECT x.id, x.f,
  concat_ws(',', CASE WHEN x.f IN ('website','software') AND x.contractor THEN 'flowfix' END, CASE WHEN x.f='flowfix' THEN 'software' END, CASE WHEN x.f='website' THEN 'software' END) AS fs,
  CASE x.f
    WHEN 'job' THEN 'Repair request (' || x.what || '). Sell it on FlowFix List to up to 3 contractors in that trade.'
    WHEN 'chillpros' THEN 'Runs commercial kitchen, refrigeration, ice or HVAC equipment. A Chill Pros service call or maintenance plan could keep it running and help avoid emergency shutdowns.'
      || CASE WHEN x.chain THEN ' Chain location: corporate often picks the vendor, so ask who handles repairs.' ELSE ' Independent: the owner or manager usually decides.' END
    WHEN 'website' THEN CASE WHEN x.lane='hot' THEN 'Asking for work or help right now. ' ELSE '' END
      || CASE WHEN x.weak_site THEN 'Only a free or social page found. A' WHEN x.source_system IN ('tx_licenses','osm_trades') THEN 'Website not checked yet. If they have none, a' ELSE 'No website found. A' END
      || ' FlowBuilt site with a quote form and online booking lets people who find them on Google request ' || x.what || ' work any time, even when they miss the call.'
      || CASE WHEN x.contractor THEN ' Could also use FlowFix List for extra jobs.' ELSE '' END
    WHEN 'software' THEN CASE WHEN x.lane='hot' THEN 'Asking for work or help right now. ' ELSE '' END
      || 'Already has a website. FlowBuilt software could add quote requests, estimate approval, booking and invoices to it, so fewer jobs slip through.'
      || CASE WHEN x.contractor THEN ' Could also use FlowFix List for extra jobs.' ELSE '' END
    ELSE 'Contractor (' || x.what || '). FlowFix List sends ready-to-call San Antonio repair jobs in their trade, which could fill open days without paying for ads. Could also use FlowBuilt software for quotes and booking.'
  END AS b FROM x)
UPDATE leads l SET fit=y.f, fits=y.fs, benefit=y.b FROM y WHERE y.id=l.id AND (l.fit,l.fits,l.benefit) IS DISTINCT FROM (y.f,y.fs,y.b)`;
// Who to call first (owner playbook 2026-12-05). Scores are the playbook's sales-potential estimates, not measured rates.
// Industry bonus: very high = towing, HVAC, auto repair, mobile mechanics; high = plumbing, roofing, electrical, detailing, landscaping, cleaning.
const INDUSTRY_BONUS = `CASE WHEN (coalesce(trade,'')||' '||coalesce(category,'')||' '||coalesce(name,'')) ~* '(tow|wrecker|roadside|hvac|air cond|heating|cooling|refrigerat|auto|car.repair|mechanic|tyre|tire)' THEN 5
  WHEN (coalesce(trade,'')||' '||coalesce(category,'')||' '||coalesce(name,'')) ~* '(plumb|roof|electric|detail|landscap|lawn|garden|clean)' THEN 2 ELSE 0 END`;
export const TARGETS = { broken_site: ['Broken website', 95, 'One-page website ($299), plus Google listing setup ($125) if needed. Bigger site: Starter website ($600).'], no_site: ['No website', 92, 'Google listing setup ($125), or a one-page website ($299).'], outdated_site: ['Outdated website', 87, 'Minor repair ($75) or Starter website ($600), or start with the $125 Google listing setup. Free Google check first if unsure.'], seeking: ['Looking for customers', 84, 'Google listing setup ($125).'], new_business: ['Newly opened', 78, 'Google listing setup ($125) to set the listing up right from day one.'], unchecked: ['Website not checked', 50, 'Look them up first. Unsure? Offer the free Google check.'], good_site: ['Good website already', 15, 'Google listing setup ($125) if the listing is weak.'] };
export const TARGET_SQL = `
WITH t AS (SELECT id, CASE
    WHEN kind<>'prospect' OR fit IN ('chillpros','job') THEN ''
    WHEN site_status='broken' THEN 'broken_site'
    WHEN coalesce(website,'')='' AND (source_system IN ('osm_trades','website_form') OR site_status='none') THEN 'no_site'
    WHEN site_status='outdated' OR (coalesce(website,'')<>'' AND website ~* '${WEAK_SITE}') THEN 'outdated_site'
    WHEN lane='hot' OR coalesce(summary,'') ~* '${ACTIVE}' THEN 'seeking'
    WHEN source_system='tx_new_business' OR coalesce(summary,'') ~* '(grand opening|just opened|newly opened|new business)' THEN 'new_business'
    WHEN site_status='ok' THEN 'good_site'
    ELSE 'unchecked' END tg FROM leads),
u AS (SELECT l.id, t.tg,
    CASE t.tg ${Object.entries({ broken_site: 95, no_site: 92, outdated_site: 87, seeking: 84, new_business: 78, unchecked: 50, good_site: 15 }).map(([k, v]) => `WHEN '${k}' THEN ${v}`).join(' ')} ELSE 0 END + CASE WHEN t.tg='' THEN 0 ELSE (${INDUSTRY_BONUS}) END AS sc,
    CASE t.tg WHEN 'broken_site' THEN l.site_finding WHEN 'outdated_site' THEN coalesce(nullif(l.site_finding,''),'They only have a free or social page, not a real website.')
      WHEN 'no_site' THEN coalesce(nullif(l.site_finding,''),'No website on their public listing. Confirm on Google before you call.')
      WHEN 'seeking' THEN 'They are actively asking for work or customers.' WHEN 'new_business' THEN coalesce(nullif(l.summary,''),'Newly opened business.')
      WHEN 'good_site' THEN 'Their website already works well. Lead with software or FlowFix jobs, not a new site.'
      WHEN 'unchecked' THEN CASE WHEN coalesce(l.website,'')<>'' THEN 'Website not checked yet. The website check bot will look at it.' ELSE 'Website unknown. Look them up on Google before you call.' END ELSE '' END AS fd
  FROM leads l JOIN t ON t.id=l.id)
UPDATE leads l SET target=u.tg, target_score=u.sc, finding=u.fd FROM u WHERE u.id=l.id AND (l.target,l.target_score,l.finding) IS DISTINCT FROM (u.tg,u.sc,u.fd)`;
// Vetting: 0-100 score for how worth a call this prospect is right now, and whether it is ready to contact.
// Problem severity + can we reach them + priority trade + how new the business or signal is + whether we have a specific finding.
export const VET_SQL = `UPDATE leads SET vet_score = LEAST(100,
    CASE target WHEN 'broken_site' THEN 40 WHEN 'no_site' THEN 32 WHEN 'outdated_site' THEN 30 WHEN 'seeking' THEN 28 WHEN 'new_business' THEN 26 WHEN 'unchecked' THEN 8 WHEN 'good_site' THEN 5 ELSE 0 END
    + CASE WHEN coalesce(phone,'')<>'' THEN 15 ELSE 0 END + CASE WHEN coalesce(email,'')<>'' THEN 10 ELSE 0 END
    + CASE WHEN target='' THEN 0 ELSE (${INDUSTRY_BONUS}) * 3 END
    + CASE WHEN coalesce(signal_at,'') ~ '^\\d{4}-\\d{2}-\\d{2}' THEN CASE WHEN left(signal_at,10)::date > current_date - 180 THEN 10 ELSE 0 END ELSE 0 END
    + CASE WHEN coalesce(site_finding,'')<>'' AND site_status IN ('broken','outdated','none') THEN 5 ELSE 0 END),
  vetted = CASE WHEN target IN ('broken_site','no_site','outdated_site','seeking','new_business') AND (coalesce(phone,'')<>'' OR coalesce(email,'')<>'') AND dnc=0 THEN 1 ELSE 0 END
  WHERE kind='prospect'`;
const GRADE_SQL = `
WITH f AS (
  SELECT id,
    CASE WHEN website ~* '${WEAK_SITE}' OR (coalesce(website,'')='' AND research_ready=1) THEN 'weak' WHEN coalesce(website,'')='' THEN 'unknown' ELSE 'real' END AS site,
    ((coalesce(summary,'')||' '||coalesce(notes,'')||' '||coalesce(research,'')) ~* '${ACTIVE}' OR coalesce(source_system,'')='website_form') AS active,
    coalesce(source_system,'')='revenue_radar' AS wrong_buyer,
    coalesce(email,'') ~* '(johnsmith@|@mysite\\.com|%7c|@example\\.)' AS junk
  FROM leads),
g AS (
  SELECT l.id, f.site, f.active, f.wrong_buyer, CASE WHEN dnc=1 THEN 0 ELSE GREATEST(0, LEAST(100,
      (CASE WHEN regexp_replace(phone,'\\D','','g') ~ '^1?[2-9][0-9]{9}$' THEN 35 ELSE 0 END)
    + (CASE WHEN email ~ '^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}' AND NOT f.junk THEN 10 ELSE 0 END)
    + (CASE WHEN contact_name <> '' THEN 10 ELSE 0 END)
    + (CASE WHEN address <> '' THEN 5 ELSE 0 END)
    + (CASE WHEN summary <> '' THEN 5 ELSE 0 END)
    + (CASE WHEN verified = 1 THEN 10 ELSE 0 END)
    + (CASE WHEN score ~ '^[0-9]+$' THEN LEAST(score::int,100)/4 WHEN score='A' THEN 25 WHEN score='B' THEN 15 ELSE 0 END)
    + (CASE WHEN rating >= 4.5 AND reviews >= 40 THEN 25 WHEN rating >= 4.3 AND reviews >= 15 THEN 12 ELSE 0 END)
    + (CASE WHEN kind='job' AND category IN ${PRIORITY} THEN 10 ELSE 0 END)
    + (CASE WHEN kind='prospect' THEN (CASE f.site WHEN 'weak' THEN 30 WHEN 'unknown' THEN 5 ELSE 10 END)
        + (CASE WHEN f.active THEN 25 ELSE 0 END) - (CASE WHEN f.wrong_buyer THEN 35 ELSE 0 END) ELSE 0 END)
    - (CASE WHEN f.junk THEN 30 ELSE 0 END)
    - (CASE WHEN signal_at IS NOT NULL AND left(signal_at,10) < to_char(now()-interval '120 days','YYYY-MM-DD') THEN 20 ELSE 0 END))) END AS grade,
    row_number() OVER (PARTITION BY kind, CASE WHEN regexp_replace(phone,'\\D','','g') ~ '^1?[2-9][0-9]{9}$' THEN right(regexp_replace(phone,'\\D','','g'),10) ELSE 'id'||l.id END
      ORDER BY (stage IN ('closed','sent','won','assigned','contacted','interested')) DESC, l.id) AS dup
    ,bool_or(dnc=1) OVER (PARTITION BY CASE WHEN regexp_replace(phone,'\\D','','g') ~ '^1?[2-9][0-9]{9}$' THEN right(regexp_replace(phone,'\\D','','g'),10) ELSE 'id'||l.id END) AS phone_blocked
    ,bool_or(dnc=1) OVER (PARTITION BY CASE WHEN trim(email)<>'' THEN lower(trim(email)) ELSE 'id'||l.id END) AS email_blocked
  FROM leads l JOIN f ON f.id=l.id),
n AS (
  SELECT g.*, CASE WHEN l.dnc=1 OR g.phone_blocked OR g.email_blocked THEN 'blocked' WHEN g.dup > 1 THEN 'dupe'
      WHEN l.complete=1 AND g.grade >= 60 THEN 'solid' WHEN g.grade >= 35 THEN 'hold' ELSE 'weak' END AS tier,
    CASE WHEN l.kind<>'prospect' OR l.stage<>'new' THEN l.lane WHEN g.wrong_buyer THEN 'research' WHEN g.active THEN 'hot'
      WHEN g.site='real' THEN 'leads' ELSE 'no_site' END AS lane,
    CASE WHEN l.kind<>'prospect' OR l.stage<>'new' OR l.need IN ('google','fresh','unsure') THEN l.need WHEN g.site='real' THEN 'leads'
      WHEN g.active AND g.site='weak' THEN 'both' ELSE 'website' END AS need
  FROM g JOIN leads l ON l.id=g.id)
UPDATE leads l SET grade=n.grade, tier=n.tier, lane=n.lane, need=n.need, graded_at=now()::text
FROM n WHERE n.id=l.id AND (l.grade IS DISTINCT FROM n.grade OR l.graded_at IS NULL OR l.tier IS DISTINCT FROM n.tier
  OR l.lane IS DISTINCT FROM n.lane OR l.need IS DISTINCT FROM n.need)`;
async function runGrader(who, log = true) {
  const leads=await q('SELECT * FROM leads ORDER BY id');
  for(let i=0;i<leads.length;i+=100){
    const batch=leads.slice(i,i+100).map(l=>({id:l.id,updated_at:l.updated_at,complete:assessLead(l).complete?1:0}));
    await q('UPDATE leads l SET complete=x.complete FROM jsonb_to_recordset($1::jsonb) AS x(id integer,updated_at text,complete integer) WHERE l.id=x.id AND l.updated_at IS NOT DISTINCT FROM x.updated_at AND l.complete IS DISTINCT FROM x.complete',JSON.stringify(batch));
  }
  const r = await q(GRADE_SQL + ' RETURNING l.id');
  await q(FIT_SQL);
  await q(TARGET_SQL);
  await q(VET_SQL);
  const researched=(await q("SELECT * FROM leads WHERE research<>'{}' OR research_ready=1")).map(l=>{const op=assessOpportunity(l);return {id:l.id,ready:op.ready?1:0,valid_until:researchUntil(op),updated_at:l.updated_at};});
  for(let i=0;i<researched.length;i+=100)await q('UPDATE leads l SET research_ready=x.ready,research_valid_until=x.valid_until FROM jsonb_to_recordset($1::jsonb) AS x(id integer,ready integer,valid_until timestamptz,updated_at text) WHERE l.id=x.id AND l.updated_at IS NOT DISTINCT FROM x.updated_at',JSON.stringify(researched.slice(i,i+100)));
  if (!log) return { changed: r.length };
  const t = await q('SELECT tier,count(*)::int n FROM leads GROUP BY 1');
  const detail = JSON.stringify({ changed: r.length, tiers: Object.fromEntries(t.map(x => [x.tier, x.n])), by: who });
  await q("INSERT INTO bot_runs(bot,detail) VALUES('grader',$1)", detail);
  await q("DELETE FROM bot_runs WHERE id NOT IN (SELECT id FROM bot_runs ORDER BY id DESC LIMIT 200)");
  return JSON.parse(detail);
}
const INGEST_COLS = ['kind','source_ref','name','trade','category','phone','email','contact_name','address','summary','score','source','dnc','stage','signal_at','verified','lane','need','website'];
async function ingest(source, rows) {
  if (!/^[a-z_]{2,40}$/.test(source)) fail(400, 'Bad source.');
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) fail(400, 'Send 1 to 100 rows per batch.');
  const evidence=new Map(rows.filter(r=>r?.research&&r.source_ref).map(r=>[String(r.source_ref).trim().slice(0,200),checked(()=>sanitizeResearch(r.research))]));
  const clean1 = [...new Map(rows.filter(r => r && typeof r.name === 'string' && r.name.trim() && r.source_ref).map(r => {
    const row=Object.fromEntries(INGEST_COLS.map(c => [c, r[c] ?? null]));row.source_ref=String(row.source_ref).trim().slice(0,200);return [row.source_ref,row];
  })).values()];
  if (!clean1.length) return 0;
  const defs = INGEST_COLS.map(c => `${c} ${['dnc','verified'].includes(c) ? 'integer' : 'text'}`).join(',');
  const r = await q(`INSERT INTO leads(source_system,${INGEST_COLS.join(',')})
    SELECT $1, CASE WHEN x.kind='job' THEN 'job' ELSE 'prospect' END, left(x.source_ref,200), left(x.name,160), left(coalesce(x.trade,''),80), left(coalesce(x.category,''),80),
      left(coalesce(x.phone,''),40), left(coalesce(x.email,''),160), left(coalesce(x.contact_name,''),120), left(coalesce(x.address,''),200), left(coalesce(x.summary,''),2000),
      left(coalesce(x.score,''),20), left(coalesce(x.source,''),2048), coalesce(x.dnc,0), coalesce(x.stage, CASE WHEN x.kind='job' THEN 'available' ELSE 'new' END), x.signal_at, coalesce(x.verified,0),
      coalesce(x.lane,'no_site'), coalesce(x.need,'website'), left(coalesce(x.website,''),300)
    FROM jsonb_to_recordset($2::jsonb) AS x(${defs})
    ON CONFLICT (source_system,source_ref) DO UPDATE SET website=CASE WHEN EXCLUDED.website<>'' THEN EXCLUDED.website ELSE leads.website END, name=EXCLUDED.name, trade=EXCLUDED.trade, category=EXCLUDED.category,
      phone=CASE WHEN EXCLUDED.phone<>'' THEN EXCLUDED.phone ELSE leads.phone END, email=CASE WHEN EXCLUDED.email<>'' THEN EXCLUDED.email ELSE leads.email END,
      contact_name=CASE WHEN EXCLUDED.contact_name<>'' THEN EXCLUDED.contact_name ELSE leads.contact_name END, address=EXCLUDED.address, summary=EXCLUDED.summary,
      score=EXCLUDED.score, source=EXCLUDED.source, signal_at=EXCLUDED.signal_at, verified=EXCLUDED.verified, dnc=GREATEST(leads.dnc,EXCLUDED.dnc),
      stage=CASE WHEN leads.stage IN ('available','new') AND EXCLUDED.stage IN ('won','dead') THEN EXCLUDED.stage ELSE leads.stage END,
      qualification=jsonb_set(leads.qualification::jsonb,'{recheck_required}','true'::jsonb)::text,
      complete=0,research_ready=0,research_valid_until=NULL,research=jsonb_set(leads.research::jsonb,'{status}','"needs_review"'::jsonb)::text,tier=CASE WHEN GREATEST(leads.dnc,EXCLUDED.dnc)=1 THEN 'blocked' ELSE 'hold' END,updated_at=now()::text
    WHERE (leads.name,leads.trade,leads.category,leads.address,leads.summary,leads.score,leads.source,leads.signal_at,leads.verified,leads.dnc,leads.phone,leads.email,leads.contact_name)
      IS DISTINCT FROM (EXCLUDED.name,EXCLUDED.trade,EXCLUDED.category,EXCLUDED.address,EXCLUDED.summary,EXCLUDED.score,EXCLUDED.source,EXCLUDED.signal_at,EXCLUDED.verified,GREATEST(leads.dnc,EXCLUDED.dnc),
      CASE WHEN EXCLUDED.phone<>'' THEN EXCLUDED.phone ELSE leads.phone END,CASE WHEN EXCLUDED.email<>'' THEN EXCLUDED.email ELSE leads.email END,CASE WHEN EXCLUDED.contact_name<>'' THEN EXCLUDED.contact_name ELSE leads.contact_name END)
    RETURNING id`, source, JSON.stringify(clean1));
  if(evidence.size){
    const leads=await q('SELECT * FROM leads WHERE source_system=$1 AND source_ref=ANY($2::text[])',source,[...evidence.keys()]);
    const updates=leads.map(l=>({id:l.id,research:JSON.stringify(evidence.get(l.source_ref)),ready:0,valid_until:null}));
    await q('UPDATE leads l SET research=x.research,research_ready=x.ready,research_valid_until=x.valid_until,updated_at=now()::text FROM jsonb_to_recordset($1::jsonb) AS x(id integer,research text,ready integer,valid_until timestamptz) WHERE l.id=x.id',JSON.stringify(updates));
  }
  return r.length;
}

// Lead bots the owner can run by hand or put on a schedule (Central time). Schedules start OFF.
export const BOTS = {
  licenses: { name: 'License bot', what: 'New Texas electrical, sign and plumbing licenses in the San Antonio area (state license records).', best: 'State records refresh overnight. If you schedule it, early morning (6 AM) catches new licenses before anyone else calls.' },
  map: { name: 'Map bot', what: 'Service businesses on public map data in the markets you turn on (towing, HVAC, auto and other trades first). No website on the listing = No-website target.', best: 'Map data changes slowly. Once a week is plenty. Turn on one new market at a time.' },
  permits: { name: 'New business bot', what: 'Businesses in your trades that opened in Bexar County in the last 6 months (Texas sales tax permits): towing, auto repair, body shops, detailing, HVAC, plumbing, electrical, roofing, landscaping, cleaning.', best: 'New permits post weekly. Once a week (Monday 6 AM) is plenty.' },
  sites: { name: 'Website check bot', what: 'Finds websites for up to 30 prospects that have none listed, then opens up to 60 websites and flags broken ones (errors, parked, dead) and outdated ones (not phone-friendly, old ©, no quote form). Pulls the phone and email from each site. Each gets a specific finding to open the call with.', best: 'Runs fast. Every day at 7 AM catches sites that broke overnight before you start calling.' },
};
const central = (d = new Date()) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(d).map(x => [x.type, x.value])); return { hour: Number(p.hour), dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) }; };
async function botStatus() {
  const sched = Object.fromEntries((await q('SELECT * FROM bot_schedules')).map(r => [r.bot, r]));
  const runs = await q("SELECT detail,created_at FROM bot_runs WHERE bot='lead_bots' ORDER BY id DESC LIMIT 20");
  const markets = JSON.parse((await one("SELECT value FROM bot_settings WHERE key='markets'"))?.value || '["san_antonio"]');
  return Object.entries(BOTS).map(([id, b]) => {
    const last = runs.map(r => ({ at: r.created_at, d: JSON.parse(r.detail) })).find(r => r.d[id]);
    const s = sched[id] || { mode: 'off', hour: 6, dow: 1 };
    return { id, ...b, ...(id === 'map' ? { markets: Object.entries(MARKETS).map(([k, [name]]) => ({ id: k, name, on: markets.includes(k) })) } : {}), mode: s.mode, hour: s.hour, dow: s.dow, last_run: last ? { at: last.at, by: last.d.by, ...last.d[id] } : null };
  });
}
async function dueBots(now = new Date()) {
  const { hour, dow } = central(now);
  const rows = await q("SELECT * FROM bot_schedules WHERE mode<>'off' AND hour=$1", hour);
  return rows.filter(r => (r.mode === 'daily' || (r.mode === 'weekly' && r.dow === dow)) && (!r.last_run || now - new Date(r.last_run) > 50 * 60e3) && BOTS[r.bot]).map(r => r.bot);
}

// Website check bot: priority trades first, then anything never checked or checked over 30 days ago.
async function siteBot({ seconds = 120, checks = 60, newFirst = false } = {}) {
  // Step 1: find websites for prospects that have none listed (newest businesses and priority trades first).
  // Works in batches for up to ~2.5 minutes per run, so each run vets as many businesses as it can.
  const t0 = Date.now(), found = [];
  while (Date.now() - t0 < seconds * 1000) {
    const noSite = await q(`SELECT id,name,email FROM leads WHERE kind='prospect' AND coalesce(website,'')='' AND web_search_at IS NULL AND fit NOT IN ('chillpros','job') AND dnc=0
      AND source_system IN ('tx_new_business','tx_licenses','osm_trades','leadbiz_buyers','manual') ORDER BY (source_system='tx_new_business') DESC, (${INDUSTRY_BONUS}) DESC, (coalesce(phone,'')<>'') DESC, id DESC LIMIT 30`);
    if (!noSite.length) break;
    const batch = await findWebsites(noSite);
    found.push(...batch);
    await q(`UPDATE leads l SET website=CASE WHEN x.website<>'' THEN x.website ELSE l.website END, web_search_at=now(),
    site_status=CASE WHEN x.website='' THEN 'none' ELSE l.site_status END,
    site_finding=CASE WHEN x.website='' THEN 'We searched for a website for this business and found none. Confirm on Google before you call.' ELSE l.site_finding END
    FROM jsonb_to_recordset($1::jsonb) AS x(id integer,website text) WHERE l.id=x.id`, JSON.stringify(batch));
  }
  // Step 2: check websites, record the finding, and fill in phone/email from the site when we don't have them.
  const due2 = await q(`SELECT id,website FROM leads WHERE kind='prospect' AND coalesce(website,'')<>'' AND fit NOT IN ('chillpros','job') AND dnc=0
    AND (site_checked_at IS NULL OR site_checked_at < now()-interval '30 days') ORDER BY site_checked_at NULLS FIRST, ${newFirst ? "(source_system='tx_new_business') DESC, " : ''}(${INDUSTRY_BONUS}) DESC, id DESC LIMIT ${Math.min(Math.max(1, checks | 0), 60)}`);
  const results = await checkSites(due2);
  if (results.length) await q(`UPDATE leads l SET site_status=x.status,site_finding=x.finding,site_checked_at=now(),
    phone=CASE WHEN coalesce(l.phone,'')='' THEN coalesce(x.phone,'') ELSE l.phone END, email=CASE WHEN coalesce(l.email,'')='' THEN coalesce(x.email,'') ELSE l.email END
    FROM jsonb_to_recordset($1::jsonb) AS x(id integer,status text,finding text,phone text,email text) WHERE l.id=x.id`, JSON.stringify(results));
  const n = s => results.filter(r => r.status === s).length;
  return { found: results.length, saved: n('broken') + n('outdated'), broken: n('broken'), outdated: n('outdated'), ok: n('ok'), searched: found.length, sites_found: found.filter(f => f.website).length, contacts: results.filter(r => r.phone || r.email).length, failed: [] };
}

// Campaign audiences: the uncontacted prospects tagged with a campaign's targets, best fit first
// (has an email, then vet score). "Find 10" runs the bots that create that kind of lead when fewer than 10 are ready.
const CAMPAIGN_WHERE = `kind='prospect' AND dnc=0 AND tier NOT IN('blocked','dupe') AND stage='new' AND target = ANY($1)
  AND (coalesce(email,'')<>'' OR coalesce(phone,'')<>'') AND id NOT IN (SELECT lead_id FROM outreach_log WHERE campaign=$2)`;
const LEAD_COLS = 'id,name,email,phone,website,contact_name,trade,category,address,finding,target,target_score,vet_score';
const campaignRows = (targets, camp, limit = 10, offset = 0) => q(`SELECT ${LEAD_COLS} FROM leads WHERE ${CAMPAIGN_WHERE}
  ORDER BY (coalesce(email,'')<>'') DESC, vet_score DESC, target_score DESC, id DESC LIMIT ${limit | 0} OFFSET ${Math.max(0, offset | 0)}`, targets, camp);
async function campaignFind(targets, camp) {
  const ready = async () => Number((await one(`SELECT count(*) n FROM leads WHERE ${CAMPAIGN_WHERE} AND coalesce(email,'')<>''`, targets, camp)).n);
  const before = await ready(), did = [];
  if (before < 10) {
    if (targets.includes('new_business')) { const r = await runBots(['permits'], 'campaign'); did.push(`New business bot added ${r.permits?.saved || 0}`); }
    if (targets.some(t => ['broken_site', 'no_site', 'outdated_site', 'unchecked', 'new_business'].includes(t))) {
      const r = await siteBot({ seconds: 35, checks: 40, newFirst: targets.includes('new_business') });
      did.push(`Website bot searched ${r.searched} businesses and checked ${r.found} sites`);
      await q(TARGET_SQL); await q(VET_SQL);
      await q("INSERT INTO bot_runs(bot,detail) VALUES('lead_bots',$1)", JSON.stringify({ sites: r, by: 'campaign' }));
    }
  }
  return { added: (await ready()) - before, did };
}

async function runBots(which, who) {
  const markets = JSON.parse((await one("SELECT value FROM bot_settings WHERE key='markets'"))?.value || '["san_antonio"]');
  const bots = { licenses: licenseBot, map: () => mapBot(markets), permits: () => permitsBot() };
  const report = {};
  for (const name of which) {
    if (name === 'sites') { report.sites = await siteBot(); continue; }
    const { source, rows, failed } = await bots[name]();
    const before = Number((await one('SELECT count(*) n FROM leads WHERE source_system=$1', source)).n);
    for (let i = 0; i < rows.length; i += 100) await ingest(source, rows.slice(i, i + 100));
    const added = Number((await one('SELECT count(*) n FROM leads WHERE source_system=$1', source)).n) - before;
    report[name] = { found: rows.length, saved: added, failed };
  }
  await q("INSERT INTO bot_runs(bot,detail) VALUES('lead_bots',$1)", JSON.stringify({ ...report, by: who }));
  for (const name of which) await q("INSERT INTO bot_schedules(bot,last_run) VALUES($1,$2) ON CONFLICT(bot) DO UPDATE SET last_run=$2", name, new Date().toISOString());
  const graded = await runGrader(who);
  return { ...report, graded };
}

// Square tells FlowBuilt when a FlowBuilt / FlowFix checkout is paid. Chill Pros payments share the Square account,
// so only payments whose checkout note names FlowBuilt (or the older FlowHQ name) or FlowFix are recorded here; everything else is ignored.
async function rawBody(req) {
  if (typeof req.rawBody === 'string' || Buffer.isBuffer(req.rawBody)) return String(req.rawBody);
  const chunks = []; for await (const c of req) chunks.push(Buffer.from(c)); return Buffer.concat(chunks).toString('utf8');
}
async function squareWebhook(req, url) {
  const body = await rawBody(req);
  const notifyUrl = process.env.SQUARE_WEBHOOK_URL || `https://${url.host}${url.pathname}`;
  if (!squareSigOk(process.env.SQUARE_WEBHOOK_SIGNATURE_KEY, notifyUrl, body, req.headers['x-square-hmacsha256-signature'])) fail(403, 'Bad signature.');
  const evt = checked(() => JSON.parse(body));
  const p = evt?.data?.object?.payment;
  if (!p || !String(evt.type || '').startsWith('payment.')) return { ignored: true };
  let note = p.note || '';
  if (!productFor(note) && p.order_id && process.env.SQUARE_ACCESS_TOKEN) {
    const o = await fetch(`https://connect.squareup.com/v2/orders/${encodeURIComponent(p.order_id)}`, { headers: { Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`, 'Square-Version': '2025-10-16' } }).then(r => r.ok ? r.json() : null).catch(() => null);
    note = [note, ...(o?.order?.line_items || []).map(l => l.name)].join(' · ');
  }
  const product = productFor(note);
  if (!product) return { ignored: true };
  const cents = Number(p.amount_money?.amount || 0);
  const before = await one('SELECT status FROM payments WHERE id=$1', p.id);
  const recorded=await q(`INSERT INTO payments(id,kind,product,amount_cents,status,buyer_email,note) VALUES($1,'payment',$2,$3,$4,$5,$6)
    ON CONFLICT(id) DO UPDATE SET status=$4,amount_cents=$3,buyer_email=CASE WHEN $5='' THEN payments.buyer_email ELSE $5 END,updated_at=to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"') WHERE payments.status<>'COMPLETED' OR $4<>'COMPLETED' RETURNING id`,
    p.id, product, cents, clean(p.status, 30), clean(p.buyer_email_address || '', 200), clean(note, 300));
  if (recorded.length && p.status === 'COMPLETED' && before?.status !== 'COMPLETED') {
    await event(null, 'payment', `Paid: ${product} $${(cents / 100).toFixed(2)}`, 1, 'owner');
    await alertOwner(`${product}: $${(cents / 100).toFixed(2)} paid${p.buyer_email_address ? ' by ' + p.buyer_email_address : ''}. Open FlowBuilt > Payments.`, 'FlowBuilt sale');
  }
  return { ok: true };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const json = (status, data) => res.status(status).json(data);
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const url = new URL(req.url, `https://${host}`);
    if (!['GET', 'POST'].includes(req.method)) fail(405, 'Method not allowed.');
    const pathname = url.pathname;
    // Machine routes: the lead sync pushes rows in, the daily cron re-grades. Each needs its own secret.
    const keyOk = (given, env) => { const want = process.env[env]; return Boolean(want && given && timingSafeEqual(Buffer.from(hash(String(given))), Buffer.from(hash(want)))); };
    if (pathname === '/api/hub/ingest' && req.method === 'POST') {
      if (!keyOk(req.headers['x-flowhq-key'], 'FLOWHQ_SYNC_KEY')) fail(403, 'Not allowed.');
      const body = typeof req.body === 'string' ? checked(()=>JSON.parse(req.body)) : req.body;
      const n = await ingest(String(body?.source || ''), body?.rows);
      await q("INSERT INTO bot_runs(bot,detail) VALUES('sync',$1)", JSON.stringify({ source: body.source, rows: n }));
      const graded = body?.grade === false&&!body?.rows?.some(r=>r?.research) ? null : await runGrader('sync');
      return json(200, { ok: true, rows: n, graded });
    }
    if (pathname === '/api/cron/grade' && req.method === 'GET') {
      const bearer = String(req.headers.authorization || '').replace(/^Bearer /, '');
      if (!keyOk(bearer, 'CRON_SECRET')) fail(403, 'Not allowed.');
      const due = await dueBots();
      if (due.length) return json(200, await runBots(due, 'schedule').catch(e => ({ error: String(e.message || e).slice(0, 200) })));
      if (central().hour === 5) return json(200, { graded: await runGrader('daily') });
      // No bot due this hour: keep vetting the backlog so leads are primed (website found and checked, contacts pulled, scored).
      const r = await siteBot({ seconds: 90, checks: 40 }).catch(e => ({ error: String(e.message || e).slice(0, 200) }));
      await q(TARGET_SQL); await q(VET_SQL);
      await q("INSERT INTO bot_runs(bot,detail) VALUES('lead_bots',$1)", JSON.stringify({ sites: r, by: 'idle' }));
      return json(200, { vetted: r });
    }
    if (pathname === '/api/square/webhook' && req.method === 'POST') return json(200, await squareWebhook(req, url));
    let b = {};
    if (req.method === 'POST') {
      if (req.headers.origin !== `https://${host}`) fail(403, 'Open this request from FlowBuilt.');
      if (!String(req.headers['content-type']).startsWith('application/json')) fail(415, 'JSON required.');
      b = req.body;
      if (!b || typeof b !== 'object' || Array.isArray(b)) fail(400, 'Invalid request.');
      if (JSON.stringify(b).length > 80000) fail(413, 'Request is too large.');
    }
    const path = url.pathname;
    const ready = Boolean(await one("SELECT id FROM users WHERE role='owner'"));
    if (path === '/api/auth/status' && req.method === 'GET') return json(200, { setup_required: !ready });
    // Public booking form on /site. Anyone can send one; rate-limited per IP and saved as an "Actively looking" lead.
    if (path === '/api/public/book' && req.method === 'POST') {
      if (clean(b.company_site, 200)) return json(200, { ok: true }); // honeypot: bots fill hidden fields
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown', key = 'book:' + ip;
      await q('DELETE FROM login_attempts WHERE at<$1', Date.now() - 3600000);
      const { n } = await one('SELECT count(*)::int n FROM login_attempts WHERE key=$1', key);
      if (n >= 5) fail(429, 'Too many requests. Please email chillprostx@gmail.com instead.');
      const name = clean(b.name, 120), business = clean(b.business, 160), phone = clean(b.phone, 40), email = clean(b.email, 160).toLowerCase();
      const want = ['website', 'leads', 'both', 'partner', 'scan', 'gcheck', 'google', 'fresh', 'custom', 'unsure'].includes(b.want) ? b.want : 'website';
      const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || '')) ? b.day : '', time = clean(b.time, 40), site = clean(b.website, 200), about = clean(b.about, 1500);
      if (!name || !business) fail(400, 'Add your name and business name.');
      if (!phone.replace(/\D/g, '') && !email.includes('@')) fail(400, 'Add a phone number or email so we can reach you.');
      if (email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) fail(400, 'Check the email address.');
      await q('INSERT INTO login_attempts VALUES($1,$2)', key, Date.now());
      if (want === 'partner') {
        await q('INSERT INTO partners(name,business,phone,email,about) VALUES($1,$2,$3,$4,$5)', name, business, phone, email, about);
        await event(null, 'partner', `New referral partner sign-up: ${business} (${name})`, 1, 'owner');
        await alertOwner(`New referral partner: ${business}. See FlowBuilt > Payments & partners.`, 'FlowBuilt partner sign-up');
        return json(200, { ok: true });
      }
      if (want === 'scan') {
        // Free website scan (standard first offer since 2026-12-06). Only public web addresses are checked:
        // no IP addresses, localhost or internal names, so the form can't be used to probe private networks.
        const host = (() => { try { return new URL(/^https?:\/\//i.test(site) ? site : 'https://' + site).hostname.toLowerCase(); } catch { return ''; } })();
        if (!host || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host) || /(^|\.)(localhost|local|internal|lan)$/.test(host))
          fail(400, 'Add your website address, like yourbusiness.com.');
        const [chk] = await checkSites([{ id: 0, website: 'https://' + host }], 1);
        const lead = await one(`INSERT INTO leads(kind,name,contact_name,phone,email,website,lane,need,stage,source_system,source_ref,summary,notes,site_status,site_finding,site_checked_at,created_at,updated_at)
          VALUES('prospect',$1,$2,$3,$4,$5,'hot','website','new','website_form',$6,$7,$8,$9,$10,now(),now()::text,now()::text) RETURNING id`,
          business, name, phone, email, host, 'scan-' + randomBytes(6).toString('hex'),
          `Asked for a FREE website scan of ${host}. Send the 3 biggest problems within 1 business day, then offer the $25 full audit.`, about,
          chk?.status || '', chk?.finding || '');
        await event(null, 'lead_request', `Free scan request: ${business} (${name}), ${host}. First look: ${chk?.finding || 'not checked'}`, 1, 'owner');
        await alertOwner(`New FREE website scan request: ${business} (${host}). First look: ${chk?.finding || 'not checked yet'} Open your FlowBuilt Lead Hub.`, 'FlowBuilt free scan request');
        await runGrader('booking', false);
        return json(200, { ok: true, id: lead.id });
      }
      if (want === 'gcheck') {
        // Free Google check (front-door offer since 2026-12-07): no website needed, just the business and its city.
        const city = clean(b.city, 80);
        if (!city) fail(400, 'Add the city your business is in.');
        const lead = await one(`INSERT INTO leads(kind,name,contact_name,phone,email,website,address,lane,need,stage,source_system,source_ref,summary,notes,created_at,updated_at)
          VALUES('prospect',$1,$2,$3,$4,$5,$6,'hot','google','new','website_form',$7,$8,$9,now()::text,now()::text) RETURNING id`,
          business, name, phone, email, site, city, 'gcheck-' + randomBytes(6).toString('hex'),
          `Asked for a FREE Google check (${city}). Send the 3 things costing them calls within 1 business day, then offer the Google listing setup ($125; first 10 customers $99).`, about);
        await event(null, 'lead_request', `Free Google check request: ${business} (${name}), ${city}`, 1, 'owner');
        await alertOwner(`New FREE Google check request: ${business} in ${city}. Open your FlowBuilt Lead Hub.`, 'FlowBuilt free Google check');
        await runGrader('booking', false);
        return json(200, { ok: true, id: lead.id });
      }
      const wants = { website: 'a website', leads: 'more jobs (leads)', both: 'a website and more jobs', google: 'Get Found on Google', fresh: 'Keep It Fresh monthly', custom: 'a custom business tool', unsure: 'not sure yet' }[want];
      const when = day ? `${day}${time ? ' ' + time : ''}` : 'no time picked';
      const lead = await one(`INSERT INTO leads(kind,name,contact_name,phone,email,website,lane,need,stage,source_system,source_ref,summary,notes,created_at,updated_at)
        VALUES('prospect',$1,$2,$3,$4,$5,'hot',$6,'new','website_form',$7,$8,$9,now()::text,now()::text) RETURNING id`,
        business, name, phone, email, site, want, 'web-' + randomBytes(6).toString('hex'),
        `Booked through the FlowBuilt website: wants ${wants}. Call requested for ${when}.`, about);
      await event(null, 'lead_request', `New booking from the website: ${business} (${name}) wants ${wants}, ${when}`, 1, 'owner');
      await alertOwner(`Someone just booked a free check (wants ${wants}). Open your FlowBuilt Lead Hub to see who and call them back.`);
      await runGrader('booking', false);
      return json(200, { ok: true, id: lead.id });
    }
    if (path === '/api/auth/setup' && req.method === 'POST') {
      if (ready) fail(409, 'Owner account already exists.');
      const expected = process.env.FLOWHQ_SETUP_TOKEN;
      if (!expected || typeof b.setup_token !== 'string' || !timingSafeEqual(Buffer.from(hash(b.setup_token)), Buffer.from(hash(expected))))
        fail(403, 'Use the private first-run setup link.');
      const id = await createUser(b.email, b.name, b.password, 'owner', null);
      await session(res, id); return json(200, { ok: true });
    }
    if (path === '/api/auth/join' && req.method === 'POST') {
      // Claim the invite atomically so it can only be used once.
      const invite = await one('UPDATE invites SET used_at=now()::text WHERE token_hash=$1 AND used_at IS NULL AND expires_at>$2 RETURNING *', hash(String(b.token || '')), Date.now());
      if (!invite) fail(401, 'This invitation is invalid or expired.');
      try { const id = await createUser(invite.email, b.name, b.password, invite.role, invite.client_id); await session(res, id); return json(200, { ok: true }); }
      catch (e) { await q('UPDATE invites SET used_at=NULL WHERE token_hash=$1', invite.token_hash); throw e; }
    }
    if (path === '/api/auth/reset' && req.method === 'POST') {
      if (!goodPassword(b.password)) fail(400, 'Use a password of 12 to 128 characters.');
      const r = await one('UPDATE password_resets SET used_at=now()::text WHERE token_hash=$1 AND used_at IS NULL AND expires_at>$2 RETURNING user_id', hash(String(b.token || '')), Date.now());
      if (!r || !(await one('SELECT id FROM users WHERE id=$1 AND active=1', r.user_id))) fail(401, 'This reset link is invalid or expired.');
      const { salt, digest } = hashPassword(b.password);
      await q('UPDATE users SET salt=$1,password_hash=$2 WHERE id=$3', salt, digest, r.user_id);
      await q('DELETE FROM sessions WHERE user_id=$1', r.user_id);
      await session(res, r.user_id); return json(200, { ok: true });
    }
    // A one-use, account-bound private link plus four-digit PIN, never a permanent PIN password.
    if (path === '/api/mmhm/activate' && req.method === 'POST') {
      const token=typeof b.token==='string'?b.token:'', pin=typeof b.pin==='string'?b.pin:'';
      if (!/^[a-f0-9]{64}$/.test(token) || !/^\d{4}$/.test(pin)) fail(401,'Invalid or expired access.');
      const row=await one(`UPDATE client_access_codes SET attempts=attempts+1,
        used_at=CASE WHEN pin_hash=$2 THEN now() ELSE used_at END
        WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() AND attempts<5
        AND user_id IN (SELECT id FROM users WHERE role='client' AND client_id=5 AND active=1)
        RETURNING user_id,(pin_hash=$2) AS valid`,hash(token),hash(token+':'+pin));
      if (!row?.valid) fail(401,'Invalid or expired access. Ask FlowBuilt for a new code.');
      await mmhmSession(res,row.user_id); return json(200,{ok:true});
    }
    // Website inquiry: strictly limited to contact information and nonclinical housing preferences.
    if (path === '/api/mmhm/inquiry' && req.method === 'POST') {
      if (clean(b.company_site,200)) return json(200,{ok:true});
      const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||'unknown';
      const key='mmhm-inquiry:'+ip, now=Date.now();
      const rate=await one('SELECT count(*)::int n FROM login_attempts WHERE key=$1 AND at>$2',key,now-600000);
      if(rate.n>=5) fail(429,'Please call MMHM instead.');
      await q('INSERT INTO login_attempts VALUES($1,$2)',key,now);
      const name=clean(b.name,120), phone=clean(b.phone,40), email=clean(b.email,160).toLowerCase();
      const category=clean(b.category,60), area=clean(b.area,60);
      if(!name || (!phone&&!email) || (email&&!EMAIL.test(email)) || b.consent!==true ||
        !['Room availability','Family inquiry','Professional referral','Hospital discharge','Nursing facility','Church or nonprofit','Police or outreach team','Case manager'].includes(category) ||
        area.length>60) fail(400,'Please complete the required fields.');
      await q(`INSERT INTO leads(name,contact_name,phone,email,trade,kind,category,stage,source,source_system,assigned_client,summary)
        VALUES($1,$1,$2,$3,'Independent living','job',$4,'assigned','MMHM website','mmhm_website',5,$5)`,name,phone,email,category,'Preferred area: '+(area||'Discuss with MMHM'));
      return json(200,{ok:true});
    }
    if (path === '/api/auth/login' && req.method === 'POST') {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const key = clean(b.email, 160).toLowerCase(), attemptKey = ip + ':' + key, since = Date.now() - 600000;
      await q('DELETE FROM login_attempts WHERE at<$1', since);
      await q('DELETE FROM sessions WHERE expires_at<$1', Date.now());
      await q('DELETE FROM invites WHERE expires_at<$1', Date.now() - 7 * 86400000);
      await q('DELETE FROM password_resets WHERE expires_at<$1', Date.now() - 7 * 86400000);
      const { n } = await one('SELECT count(*)::int n FROM login_attempts WHERE key=$1', attemptKey);
      if (n >= 10) fail(429, 'Too many sign-in attempts. Try again in 10 minutes.');
      // Also cap tries per account from all IPs, so rotating IPs can't brute-force one login.
      const acct = 'acct:' + key, { n: na } = await one('SELECT count(*)::int n FROM login_attempts WHERE key=$1', acct);
      if (na >= 30) fail(429, 'Too many sign-in attempts. Try again in 10 minutes.');
      await q('INSERT INTO login_attempts VALUES($1,$2),($3,$2)', attemptKey, Date.now(), acct);
      if (typeof b.password !== 'string' || b.password.length > 128) fail(401, 'Email or password is incorrect.');
      const u = await one('SELECT * FROM users WHERE email=$1 AND active=1', key);
      const digest = scryptSync(b.password, u?.salt || 'invalid-user-salt', 64);
      if (!u || !timingSafeEqual(digest, Buffer.from(u.password_hash, 'hex'))) fail(401, 'Email or password is incorrect.');
      await q('DELETE FROM login_attempts WHERE key=$1 OR key=$2', attemptKey, acct);
      await session(res, u.id); return json(200, { ok: true });
    }
    if(path==='/api/mmhm/login' && req.method==='POST'){
      const email=clean(b.email,160).toLowerCase(), password=b.password;
      const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||'unknown';
      const key='mmhm-login:'+ip, acct='mmhm-login:account', now=Date.now();
      const counts=await one('SELECT count(*) FILTER (WHERE key=$1)::int AS ip_count,count(*) FILTER (WHERE key=$2)::int AS account_count FROM login_attempts WHERE key IN ($1,$2) AND at>$3',key,acct,now-600000);
      if(counts.ip_count>=5||counts.account_count>=20)fail(429,'Too many attempts. Try again later.');
      await q('INSERT INTO login_attempts VALUES($1,$3),($2,$3)',key,acct,now);
      if(typeof password!=='string'||password.length>128)fail(401,'Email or password is incorrect.');
      const u=await one("SELECT id,salt,password_hash FROM users WHERE email=$1 AND role='client' AND client_id=5 AND active=1",email);
      const digest=scryptSync(password,u?.salt||'invalid-user-salt',64);
      if(!u||!timingSafeEqual(digest,Buffer.from(u.password_hash,'hex')))fail(401,'Email or password is incorrect.');
      await q('DELETE FROM login_attempts WHERE key IN ($1,$2)',key,acct);
      await mmhmSession(res,u.id);return json(200,{ok:true});
    }
    if(path==='/api/mmhm/logout' && req.method==='POST'){
      const token=String(req.headers.cookie||'').match(/(?:^|;\s*)mmhm_session=([A-Za-z0-9_-]+)/)?.[1];
      if(token)await q('DELETE FROM sessions WHERE token_hash=$1',hash('mmhm:'+token));
      res.setHeader('Set-Cookie','mmhm_session=; HttpOnly; Secure; SameSite=Strict; Path=/api/mmhm; Max-Age=0');
      return json(200,{ok:true});
    }
    const cookie = String(req.headers.cookie || '').match(/(?:^|;\s*)flowhq_session=([A-Za-z0-9_-]+)/)?.[1];
    const scoped=path.startsWith('/api/mmhm/')?String(req.headers.cookie||'').match(/(?:^|;\s*)mmhm_session=([A-Za-z0-9_-]+)/)?.[1]:null;
    const sessionKey=scoped?hash('mmhm:'+scoped):cookie?hash(cookie):null;
    const user = sessionKey ? await one('SELECT u.id,u.name,u.email,u.role,u.client_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2 AND u.active=1', sessionKey, Date.now()) : null;
    if (!user) fail(401, 'Sign in to FlowBuilt.');

    if(path==='/api/mmhm/access-code' && req.method==='POST'){
      // Only the master owner can issue a new code.
      if(user.role!=='owner'||scoped)fail(403,'Owner access required.');
      const u=await one("SELECT id FROM users WHERE client_id=5 AND role='client' AND active=1");
      if(!u)fail(404,'Client account not available.');
      const token=randomBytes(32).toString('hex'),pin=String(randomInt(0,10000)).padStart(4,'0');
      await q('UPDATE client_access_codes SET used_at=now() WHERE user_id=$1 AND used_at IS NULL',u.id);
      await q("INSERT INTO client_access_codes(token_hash,user_id,pin_hash,expires_at) VALUES($1,$2,$3,now()+interval '48 hours')",hash(token),u.id,hash(token+':'+pin));
      return json(200,{link:'https://'+host+'/mmhm/#access='+token,pin,expires_hours:48});
    }
    if (path === '/api/mmhm/portal' && req.method === 'GET') {
      if (!(user.role==='owner'||(user.role==='client'&&user.client_id===5))) fail(403,'Account not available.');
      const rows=await q(`SELECT id,name,contact_name,phone,email,category,stage,source_system,created_at,
        CASE WHEN source_system IN ('mmhm_website','mmhm_partner') THEN summary ELSE '' END AS summary, CASE WHEN source_system='mmhm_partner' THEN website ELSE '' END AS website
        FROM leads WHERE assigned_client=5 AND kind='job' AND dnc=0 ORDER BY id DESC LIMIT 300`);
      return json(200,{name:user.role==='owner'?'Owner preview':user.name,preview:user.role==='owner',leads:rows});
    }
    if (path === '/api/mmhm/lead-status' && req.method === 'POST') {
      if(user.role!=='client'||user.client_id!==5) fail(403,'Client access required.');
      if(!Number.isSafeInteger(Number(b.id))||!['assigned','sent','won','dead'].includes(b.stage)) fail(400,'Choose a valid status.');
      const rows=await q("UPDATE leads SET stage=$1,updated_at=now()::text WHERE id=$2 AND assigned_client=5 AND kind='job' AND dnc=0 RETURNING id",b.stage,Number(b.id));
      if(!rows.length) fail(404,'Lead unavailable.');
      return json(200,{ok:true});
    }
    if (path === '/api/auth/logout' && req.method === 'POST') {
      await q('DELETE FROM sessions WHERE token_hash=$1', hash(cookie));
      res.setHeader('Set-Cookie', 'flowhq_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
      return json(200, { ok: true });
    }
    if (path === '/api/dashboard' && req.method === 'GET') {
      const COLS = "id,name,rep_id,status,updated_at,brand_color,(brand_logo<>'') has_logo,md5(brand_logo) logo_v";
      const clients = user.role === 'owner' ? await q(`SELECT ${COLS} FROM clients ORDER BY id DESC`)
        : user.role === 'rep' ? await q(`SELECT ${COLS} FROM clients WHERE rep_id=$1 ORDER BY id DESC`, user.id)
        : await q(`SELECT ${COLS} FROM clients WHERE id=$1`, user.client_id);
      const ids = new Set(clients.map(c => c.id));
      const events = (await q('SELECT * FROM events ORDER BY id DESC LIMIT 500'))
        .filter(e => AUDIENCE[user.role].includes(e.audience) && (e.client_id === null ? user.role === 'owner' : ids.has(e.client_id))).slice(0, 50);
      const pref = await one('SELECT * FROM preferences WHERE user_id=$1', user.id);
      const reps = user.role === 'owner' ? await q("SELECT id,name,email,active FROM users WHERE role='rep' ORDER BY id") : [];
      const client_users = user.role === 'owner' ? await q("SELECT u.id,u.name,u.email,u.active,u.client_id,c.name client_name FROM users u LEFT JOIN clients c ON c.id=u.client_id WHERE u.role='client' ORDER BY u.id") : [];
      return json(200, { user, clients, events, preferences: pref, reps, client_users, notification_count: events.filter(e => e.id > pref.seen_event && e.attention).length });
    }
    if (path === '/api/preferences' && req.method === 'POST') {
      const { latest } = await one('SELECT coalesce(max(id),0)::int latest FROM events');
      if (b.mark_seen) await q('UPDATE preferences SET seen_event=$1 WHERE user_id=$2', latest, user.id);
      await q('UPDATE preferences SET notify_open=$1 WHERE user_id=$2', b.notify_open === true ? 1 : 0, user.id);
      return json(200, { ok: true });
    }
    if (path === '/api/clients' && req.method === 'POST') {
      owner(user); const name = clean(b.name, 160); if (!name) fail(400, 'Enter the business name.');
      const rep = Number(b.rep_id) || null;
      if (rep && !(await one("SELECT id FROM users WHERE id=$1 AND role='rep' AND active=1", rep))) fail(400, 'Choose an active salesperson.');
      const { id } = await one('INSERT INTO clients(name,rep_id) VALUES($1,$2) RETURNING id', name, rep);
      await event(id, 'client_created', `New account: ${name}`); return json(200, { id });
    }
    if (path === '/api/client/update' && req.method === 'POST') {
      owner(user); const c = await requireClient(user, Number(b.client_id));
      const name = clean(b.name, 160) || c.name;
      const rep = b.rep_id === undefined ? c.rep_id : Number(b.rep_id) || null;
      if (rep && !(await one("SELECT id FROM users WHERE id=$1 AND role='rep' AND active=1", rep))) fail(400, 'Choose an active salesperson.');
      await q('UPDATE clients SET name=$1,rep_id=$2 WHERE id=$3', name, rep, c.id);
      if (name !== c.name) await event(c.id, 'client_updated', `${c.name} renamed to ${name}`);
      if (rep !== c.rep_id) await event(c.id, 'client_updated', `${name}: salesperson ${rep ? 'assigned' : 'removed'}`);
      return json(200, { ok: true });
    }
    if (path === '/api/client/status' && req.method === 'POST') {
      owner(user); const c = await requireClient(user, Number(b.client_id));
      if (!STAGES.includes(b.status) && b.status !== 'cancelled') fail(400, 'Choose a valid stage.');
      if (b.status !== 'cancelled' && STAGES.indexOf(b.status) !== STAGES.indexOf(c.status) + 1) fail(409, 'Move one stage at a time after its checks pass.');
      if (!clean(b.evidence, 1500)) fail(400, 'Record the evidence supporting this stage change.');
      if (b.status === 'review' && !(await one('SELECT id FROM intakes WHERE client_id=$1', c.id))) fail(409, 'A customer intake must be submitted before review.');
      if (b.status === 'approved' && (await one("SELECT decision FROM messages WHERE client_id=$1 AND approval=1 AND target='client' ORDER BY id DESC LIMIT 1", c.id))?.decision!=='approved') fail(409, 'The latest client approval request must be approved first.');
      await q(`UPDATE clients SET status=$1,updated_at=to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"') WHERE id=$2`, b.status, c.id);
      await event(c.id, 'stage_changed', `${c.name}: ${b.status}. ${clean(b.evidence, 1500)}`); return json(200, { ok: true });
    }
    if (path === '/api/invites' && req.method === 'POST') {
      owner(user); if (!['rep', 'client'].includes(b.role)) fail(400, 'Choose salesperson or client access.');
      const email = clean(b.email, 160).toLowerCase(); if (!EMAIL.test(email)) fail(400, 'Enter the intended recipient email.');
      const client = b.role === 'client' ? Number(b.client_id) : null;
      if (b.role === 'client' && !client) fail(400, 'Choose an account.');
      if (client) await requireClient(user, client);
      const token = secret();
      await q('INSERT INTO invites VALUES($1,$2,$3,$4,$5,NULL)', hash(token), b.role, client, email, Date.now() + 48 * 3600000);
      return json(200, { invitation: `https://${host}/#invite=${token}`, expires_in_hours: 48, delivery: 'Not sent. Copy the link and send it to them yourself.' });
    }
    if (path === '/api/users/disable' && req.method === 'POST') {
      owner(user); const id = Number(b.user_id);
      if (id === user.id || !(await one('SELECT id FROM users WHERE id=$1', id))) fail(400, 'Choose another account.');
      await q('UPDATE users SET active=0 WHERE id=$1', id); await q('DELETE FROM sessions WHERE user_id=$1', id);
      return json(200, { ok: true });
    }
    if (path === '/api/users/enable' && req.method === 'POST') {
      owner(user); const u = await one("SELECT id FROM users WHERE id=$1 AND role<>'owner'", Number(b.user_id));
      if (!u) fail(400, 'Choose another account.');
      await q('UPDATE users SET active=1 WHERE id=$1', u.id); return json(200, { ok: true });
    }
    if (path === '/api/users/reset' && req.method === 'POST') {
      owner(user); const u = await one('SELECT id,active FROM users WHERE id=$1', Number(b.user_id));
      if (!u || !u.active) fail(400, 'Choose an active account.');
      const token = secret();
      await q('INSERT INTO password_resets VALUES($1,$2,$3,NULL)', hash(token), u.id, Date.now() + 24 * 3600000);
      return json(200, { link: `https://${host}/#reset=${token}`, expires_in_hours: 24, delivery: 'Not sent. Copy the link and send it to them yourself.' });
    }
    if (path === '/api/auth/password' && req.method === 'POST') {
      const row = await one('SELECT salt,password_hash FROM users WHERE id=$1', user.id);
      if (typeof b.current_password !== 'string' || b.current_password.length > 128 || !timingSafeEqual(scryptSync(b.current_password, row.salt, 64), Buffer.from(row.password_hash, 'hex'))) fail(401, 'Your current password is incorrect.');
      if (!goodPassword(b.new_password)) fail(400, 'Use a new password of 12 to 128 characters.');
      const { salt, digest } = hashPassword(b.new_password);
      await q('UPDATE users SET salt=$1,password_hash=$2 WHERE id=$3', salt, digest, user.id);
      await q('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', user.id, hash(cookie));
      return json(200, { ok: true });
    }
    if (path === '/api/client' && req.method === 'GET') {
      const c = await requireClient(user, Number(url.searchParams.get('id')));
      const all = await q('SELECT m.id,m.client_id,m.sender_id,m.target,m.subject,m.approval,m.decision,m.created_at,u.name sender_name,u.role sender_role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.client_id=$1 ORDER BY m.id DESC', c.id);
      const messages = []; for (const m of all) if (await visibleMessage(user, m)) messages.push(m);
      const intakes = (await q('SELECT id,form_id,version,answers,created_at FROM intakes WHERE client_id=$1 ORDER BY id DESC', c.id)).map(i => ({ ...i, answers: JSON.parse(i.answers) }));
      return json(200, { client: c, messages, intakes });
    }
    if (path === '/api/messages' && req.method === 'POST') {
      const c = await requireClient(user, Number(b.client_id)); const target = clean(b.target, 10);
      if (!['owner', 'rep', 'client'].includes(target) || (user.role === 'client' && target !== 'owner' && target !== 'rep')) fail(400, 'Choose a permitted recipient.');
      if (target === user.role) fail(400, 'Choose someone other than yourself.');
      if (target === 'rep' && !c.rep_id) fail(400, 'This account has no salesperson yet. Assign one first.');
      const subject = clean(b.subject, 160), text = clean(b.body, 12000); if (!subject || !text) fail(400, 'Enter a subject and message.');
      const approval = b.approval === true ? 1 : 0; if (approval && user.role === 'client') fail(403, 'Only staff can request an approval.');
      const { id } = await one('INSERT INTO messages(client_id,sender_id,target,subject,body,approval) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', c.id, user.id, target, subject, text, approval);
      await event(c.id, approval ? 'approval_requested' : 'message_received', `${c.name}: ${approval ? 'approval requested' : 'new message'} - ${subject}`, 1, await messageAudience({ sender_id: user.id, target }));
      return json(200, { id });
    }
    if (path === '/api/message' && req.method === 'GET') {
      const m = await one('SELECT m.*,u.name sender_name,u.role sender_role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.id=$1', Number(url.searchParams.get('id')));
      if (!m || !(await visibleMessage(user, m))) fail(404, 'Message not found.');
      if (m.sender_id !== user.id && m.target === user.role) {
        const saved = await q('INSERT INTO message_views(message_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING message_id', m.id, user.id);
        if (saved.length) await event(m.client_id, 'message_opened', `Message viewed by its ${user.role === 'rep' ? 'salesperson' : user.role} recipient: ${m.subject}`, 0, await messageAudience(m));
      }
      return json(200, { message: m, can_decide: Boolean(m.approval && m.target === user.role && m.sender_id !== user.id && m.decision === 'pending') });
    }
    if (path === '/api/message/decision' && req.method === 'POST') {
      const m = await one('SELECT * FROM messages WHERE id=$1', Number(b.message_id));
      if (!m || !(await visibleMessage(user, m))) fail(404, 'Message not found.');
      if (!m.approval || m.target !== user.role || m.sender_id === user.id) fail(403, 'Only the intended recipient can decide.');
      if (!['approved', 'declined'].includes(b.decision)) fail(400, 'Choose approve or decline.');
      const changed = await q("UPDATE messages SET decision=$1 WHERE id=$2 AND decision='pending' RETURNING id", b.decision, m.id);
      if (!changed.length) fail(409, 'This request was already decided.');
      await event(m.client_id, 'approval_decision', `${m.subject}: ${b.decision}`, 1, await messageAudience(m)); return json(200, { ok: true });
    }
    // Account chat box: plain-language status questions, change requests and scheduling (lib/assistant.js).
    if (path === '/api/assistant' && req.method === 'GET') {
      const c = await requireClient(user, Number(url.searchParams.get('client_id')));
      return json(200, { chat: await assistant.history(c.id, user.role), ai: Boolean(process.env.ANTHROPIC_API_KEY) });
    }
    if (path === '/api/assistant' && req.method === 'POST') {
      const c = await requireClient(user, Number(b.client_id));
      const text = clean(b.text, 2000); if (!text) fail(400, 'Type a message.');
      if (await assistant.recentCount(user.id) >= assistant.LIMIT_PER_HOUR) fail(429, 'That is a lot of messages this hour. Please wait a bit or call us.');
      const visible = m => user.role === 'owner' || (user.role === 'client' ? (m.sender_role === 'client' || m.target === 'client') : (m.target !== 'owner' || m.sender_role === 'rep'));
      const fileRequest = async (kind, summary, original) => {
        const label = { change: 'Change request', schedule: 'Scheduling request', update: 'Update request', other: 'Chat message' }[kind];
        await one('INSERT INTO messages(client_id,sender_id,target,subject,body,approval) VALUES($1,$2,$3,$4,$5,0) RETURNING id', c.id, user.id, 'owner',
          clean(`${label}: ${summary}`, 160), clean(`${summary}\n\nTheir words: "${original}"\n\n(Sent from the account chat box.)`, 12000));
        await event(c.id, 'message_received', `${c.name}: ${label.toLowerCase()} from chat`, 1, await messageAudience({ sender_id: user.id, target: 'owner' }));
        await alertOwner(`${c.name} (${user.name}): ${label} - ${summary}`, kind === 'schedule' ? 'FlowBuilt: scheduling request' : 'FlowBuilt: client chat');
      };
      return json(200, await assistant.send({ client: c, user, text, visible, fileRequest }));
    }
    if (path === '/api/forms' && req.method === 'GET') return json(200, { forms: FORMS.filter(f => user.role === 'owner' || f.group !== 'company') });
    if (path === '/api/intake' && req.method === 'POST') {
      const parsed = checked(() => validateSubmission(b, user.role === 'owner'));
      const client = parsed.form.group === 'company' ? null : Number(b.client_id);
      if (client) await requireClient(user, client);
      if (parsed.form.group !== 'company' && !client) fail(400, 'Choose an account.');
      if (user.role === 'rep') fail(403, 'The customer must submit their own intake.');
      const answers = JSON.stringify(parsed.answers);
      const previous = await one('SELECT * FROM intakes WHERE user_id=$1 AND nonce=$2', user.id, b.submission_key);
      if (previous) {
        if (previous.answers !== answers || previous.form_id !== parsed.form.id || previous.client_id !== client) fail(409, 'That reference was used for a different submission.');
        return json(200, { id: previous.id, duplicate: true });
      }
      const { id } = await one('INSERT INTO intakes(client_id,user_id,form_id,version,answers,nonce) VALUES($1,$2,$3,$4,$5,$6) RETURNING id', client, user.id, parsed.form.id, parsed.form.version, answers, b.submission_key);
      const account = client ? (await one('SELECT name FROM clients WHERE id=$1', client)).name + ': ' : '';
      await event(client, 'intake_submitted', `${account}${parsed.form.title} sent in for review`, 1, client ? 'all' : 'owner'); return json(200, { id });
    }
    if (path === '/api/brain/policy') {
      if (user.role === 'client') fail(403, 'Sales access required.');
      if (req.method === 'GET') { const p = await one('SELECT policy FROM policies ORDER BY id DESC LIMIT 1'); return json(200, { policy: p ? JSON.parse(p.policy) : null }); }
      owner(user); const p = checked(() => policyInput(b.policy));
      await q('INSERT INTO policies(policy) VALUES($1)', JSON.stringify(p)); return json(200, { ok: true });
    }
    if (path === '/api/brain/plan' && req.method === 'POST') {
      if (user.role === 'client') fail(403, 'Sales access required.'); await requireClient(user, Number(b.client_id));
      const p = await one('SELECT policy FROM policies ORDER BY id DESC LIMIT 1');
      return json(200, checked(() => salesPlan(b, p ? JSON.parse(p.policy) : null)));
    }
    if (path === '/api/brain/research' && req.method === 'POST') {
      if (user.role === 'client') fail(403, 'Sales access required.'); await requireClient(user, Number(b.client_id));
      if (!process.env.OPENAI_API_KEY) fail(503, 'Call prep AI is not connected on the web version yet. Pitch plans still work.');
      try { return json(200, await researchBusiness(b)); } catch (e) { fail(e.status || 400, e.message); }
    }
    if (path.startsWith('/api/builder')) {
      owner(user);
      if (path === '/api/builder' && req.method === 'GET') return json(200, { projects: await q('SELECT p.id,p.title,p.stage,p.client_id,p.updated_at,(SELECT count(*)::int FROM builder_drafts d WHERE d.project_id=p.id) drafts FROM builder_projects p ORDER BY p.updated_at DESC LIMIT 100'), stages: builder.STAGES });
      if (path === '/api/builder/project' && req.method === 'GET') return json(200, await builder.view(Number(url.searchParams.get('id'))) || fail(404, 'Project not found.'));
      if (path === '/api/builder/preview' && req.method === 'GET') {
        const d = await one('SELECT html FROM builder_drafts WHERE id=$1', Number(url.searchParams.get('id'))) || fail(404, 'Draft not found.');
        res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.status(200).send(d.html);
      }
      if (path === '/api/builder/new' && req.method === 'POST') { const t = clean(b.title || '', 120) || fail(400, 'Name the project.'); return json(200, await one('INSERT INTO builder_projects(title,client_id) VALUES($1,$2) RETURNING id', t, Number(b.client_id) || null)); }
      if (path === '/api/builder/send' && req.method === 'POST') { const t = String(b.text || '').trim().slice(0, 8000) || fail(400, 'Type a message.'); const logo = typeof b.logo === 'string' && b.logo.length < 1500000 ? b.logo : ''; return json(200, await builder.send(Number(b.project_id), t, logo)); }
      if (path === '/api/builder/pick' && req.method === 'POST') { const d = await one('SELECT id,project_id,label FROM builder_drafts WHERE id=$1', Number(b.draft_id)) || fail(404, 'Draft not found.'); await q("UPDATE builder_projects SET picked=$1,stage=CASE WHEN stage IN ('intake','options') THEN 'refine' ELSE stage END,updated_at=now() WHERE id=$2", d.id, d.project_id); await q("INSERT INTO builder_messages(project_id,role,content) VALUES($1,'user',$2)", d.project_id, `I'm picking "${d.label}". Use it as the base from here.`); return json(200, await builder.view(d.project_id)); }
      if (path === '/api/builder/stage' && req.method === 'POST') { const st = builder.STAGES.includes(b.stage) ? b.stage : fail(400, 'Bad step.'); await q('UPDATE builder_projects SET stage=$1,updated_at=now() WHERE id=$2', st, Number(b.project_id)); return json(200, await builder.view(Number(b.project_id))); }
      fail(404, 'Not found.');
    }
    if (path === '/api/client/brand' && req.method === 'POST') {
      owner(user); const c = await one('SELECT id FROM clients WHERE id=$1', Number(b.client_id)) || fail(404, 'Account not found.');
      const color = String(b.brand_color || ''); if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) fail(400, 'Pick a color.');
      const logo = String(b.brand_logo || ''); if (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 400000)) fail(400, 'Use a PNG, JPG or WebP logo under 300 KB.');
      await q('UPDATE clients SET brand_color=$1, brand_logo=CASE WHEN $3 THEN $2 ELSE brand_logo END WHERE id=$4', color, logo, b.brand_logo !== undefined, c.id);
      return json(200, { ok: true });
    }
    if (path === '/api/hub/grade' && req.method === 'POST') { owner(user); return json(200, await runGrader('owner')); }
    if (path === '/api/hub/bots' && req.method === 'GET') { owner(user); return json(200, { bots: await botStatus(), now: central() }); }
    if (path === '/api/hub/bots' && req.method === 'POST') { owner(user); const which = BOTS[b.bot] ? [b.bot] : Object.keys(BOTS); const r = await runBots(which, 'owner'); return json(200, { ...r, bots: await botStatus() }); }
    if (path === '/api/hub/markets' && req.method === 'POST') {
      owner(user); const on = (Array.isArray(b.markets) ? b.markets : []).filter(k => MARKETS[k]);
      if (!on.length) fail(400, 'Keep at least one market on.');
      await q("INSERT INTO bot_settings(key,value) VALUES('markets',$1) ON CONFLICT(key) DO UPDATE SET value=$1", JSON.stringify(on));
      return json(200, { bots: await botStatus() });
    }
    if (path === '/api/hub/bots/schedule' && req.method === 'POST') {
      owner(user); if (!BOTS[b.bot]) fail(400, 'Unknown bot.');
      const mode = ['off', 'daily', 'weekly'].includes(b.mode) ? b.mode : fail(400, 'Pick off, daily or weekly.');
      const hour = Number.isInteger(b.hour) && b.hour >= 0 && b.hour < 24 ? b.hour : 6, dow = Number.isInteger(b.dow) && b.dow >= 0 && b.dow < 7 ? b.dow : 1;
      await q('INSERT INTO bot_schedules(bot,mode,hour,dow) VALUES($1,$2,$3,$4) ON CONFLICT(bot) DO UPDATE SET mode=$2,hour=$3,dow=$4', b.bot, mode, hour, dow);
      return json(200, { bots: await botStatus() });
    }
    // Outreach campaigns (owner): who to send to, log each send, optional server-side email once a sender is set up.
    // Salespeople: the owner sends the best open prospects to a salesperson; they work them from "My leads".
    if (path === '/api/leads/assign' && req.method === 'POST') {
      owner(user); const rep = await one("SELECT id,name FROM users WHERE id=$1 AND role='rep' AND active=1", Number(b.rep_id)) || fail(400, 'Choose an active salesperson.');
      const n = Math.min(Math.max(Number(b.count) || 10, 1), 50);
      const rows = await q(`UPDATE leads SET rep_id=$1, updated_at=now()::text WHERE id IN (SELECT id FROM leads WHERE kind='prospect' AND dnc=0 AND tier NOT IN('blocked','dupe')
        AND stage='new' AND rep_id IS NULL AND id NOT IN (SELECT lead_id FROM outreach_log)
        ORDER BY (coalesce(address,'')<>'') DESC, vetted DESC, vet_score DESC, target_score DESC, address, id DESC LIMIT ${n}) RETURNING id`, rep.id);
      return json(200, { sent: rows.length, to: rep.name });
    }
    if (path === '/api/my-leads' && req.method === 'GET') {
      if (!user || !['rep', 'owner'].includes(user.role)) fail(403, 'Salespeople only.');
      const rows = await q(`SELECT ${LEAD_COLS},stage,notes FROM leads WHERE rep_id=$1 AND stage IN('new','contacted','interested') ORDER BY (stage='interested') DESC, vet_score DESC LIMIT 100`, user.id);
      return json(200, { rows: rows.map(r => ({ ...r, offer: TARGETS[r.target]?.[2] || 'Not sure what they need? Offer the free Google check.', notes: String(r.notes || '').slice(-600) })) });
    }
    if (path === '/api/my-leads/update' && req.method === 'POST') {
      if (!user || !['rep', 'owner'].includes(user.role)) fail(403, 'Salespeople only.');
      const stage = { called: 'contacted', emailed: 'contacted', interested: 'interested', no: 'lost', sold: 'interested' }[b.result] || fail(400, 'Pick a result.');
      const note = clean(b.note || '', 400);
      const before = await one('SELECT stage FROM leads WHERE id=$1 AND rep_id=$2', Number(b.id), user.id) || fail(404, 'Lead not found.');
      await q('UPDATE leads SET next_at=$1 WHERE id=$2 AND rep_id=$3', stage === 'lost' ? plusDays(60) : nextFor(stage, b.next_at), Number(b.id), user.id);
      await logMove(Number(b.id), before.stage, stage);
      const r = await one(`UPDATE leads SET stage=$1, notes=left(coalesce(notes,'') || $2, 4000), updated_at=now()::text WHERE id=$3 AND rep_id=$4 RETURNING id`,
        stage, `\n${new Date().toISOString().slice(0, 10)} ${user.name}: ${b.result}${note ? ' - ' + note : ''}`, Number(b.id), user.id) || fail(404, 'Lead not found.');
      if (['called', 'emailed'].includes(b.result)) await q("INSERT INTO outreach_log(lead_id,campaign,channel,step) VALUES($1,'rep',$2,1)", r.id, b.result === 'called' ? 'call' : 'email');
      return json(200, { ok: true });
    }
    if (path === '/api/campaign/audience' && req.method === 'GET') {
      owner(user); const camp = clean(url.searchParams.get('campaign') || '', 40), step = Number(url.searchParams.get('step')) || 1;
      const targets = String(url.searchParams.get('targets') || '').split(',').filter(t => TARGETS[t]), offset = Number(url.searchParams.get('offset')) || 0;
      const rows = step === 1 ? await campaignRows(targets, camp, 10, offset)
        : await q(`SELECT ${LEAD_COLS.split(',').map(c => 'l.' + c).join(',')} FROM leads l WHERE kind='prospect' AND dnc=0 AND l.stage='contacted'
            AND EXISTS (SELECT 1 FROM outreach_log o WHERE o.lead_id=l.id AND o.campaign=$1 AND o.step=$2 AND o.created_at < now()-interval '3 days')
            AND NOT EXISTS (SELECT 1 FROM outreach_log o WHERE o.lead_id=l.id AND o.campaign=$1 AND o.step=$3) ORDER BY l.vet_score DESC LIMIT 40`, camp, step - 1, step);
      const total = step === 1 ? Number((await one(`SELECT count(*) n FROM leads WHERE ${CAMPAIGN_WHERE}`, targets, camp)).n) : rows.length;
      const sentToday = (await one("SELECT count(*)::int n FROM outreach_log WHERE channel='email_auto' AND created_at > now()-interval '24 hours'")).n;
      return json(200, { rows, total, offset, sender: Boolean(process.env.RESEND_API_KEY && process.env.OUTREACH_FROM), sent_today: sentToday, daily_cap: 40 });
    }
    if (path === '/api/campaign/find' && req.method === 'POST') {
      owner(user); const camp = clean(b.campaign, 40) || fail(400, 'Campaign missing.');
      const targets = (Array.isArray(b.targets) ? b.targets : []).filter(t => TARGETS[t]); if (!targets.length) fail(400, 'Campaign has no targets.');
      return json(200, await campaignFind(targets, camp));
    }
    if (path === '/api/campaign/counts' && req.method === 'GET') {
      owner(user);
      const rows = await q(`SELECT target, count(*)::int n, count(*) FILTER (WHERE coalesce(email,'')<>'')::int with_email FROM leads
        WHERE kind='prospect' AND dnc=0 AND tier NOT IN('blocked','dupe') AND stage='new' AND (coalesce(email,'')<>'' OR coalesce(phone,'')<>'') GROUP BY 1`);
      return json(200, { counts: Object.fromEntries(rows.map(r => [r.target, { n: r.n, email: r.with_email }])) });
    }
    if (path === '/api/campaign/sent' && req.method === 'POST') {
      owner(user); const l = await one('SELECT id,notes,stage,dnc FROM leads WHERE id=$1', Number(b.lead_id)) || fail(404, 'Lead not found.');
      const camp = clean(b.campaign, 40) || fail(400, 'Campaign missing.'), step = Number(b.step) || 1, channel = ['email', 'call', 'post'].includes(b.channel) ? b.channel : 'email';
      await q('INSERT INTO outreach_log(lead_id,campaign,channel,step) VALUES($1,$2,$3,$4)', l.id, camp, channel, step);
      await q(`UPDATE leads SET stage=CASE WHEN stage='new' THEN 'contacted' ELSE stage END, notes=left(notes || $1, 4000), updated_at=now()::text WHERE id=$2`, `\n${new Date().toISOString().slice(0, 10)}: ${channel} ${step} sent (${camp})`, l.id);
      return json(200, { ok: true });
    }
    if (path === '/api/campaign/send' && req.method === 'POST') {
      owner(user);
      if (!process.env.RESEND_API_KEY || !process.env.OUTREACH_FROM) fail(503, 'Automatic sending is not set up yet. Use Open email for each lead for now.');
      const sentToday = (await one("SELECT count(*)::int n FROM outreach_log WHERE channel='email_auto' AND created_at > now()-interval '24 hours'")).n;
      const items = (Array.isArray(b.items) ? b.items : []).slice(0, Math.max(0, 40 - sentToday));
      const camp = clean(b.campaign, 40) || fail(400, 'Campaign missing.'), step = Number(b.step) || 1;
      const footer = `\n\n--\nFlowBuilt, a dba of Chill Professionals LLC · ${process.env.OUTREACH_ADDRESS || '15226 Preston Pass, San Antonio, TX 78247'}\nReply "stop" and I won't email again.`;
      let sent = 0; const failed = [];
      for (const it of items) {
        const l = await one("SELECT id,email,dnc,stage FROM leads WHERE id=$1 AND dnc=0 AND email<>''", Number(it.lead_id));
        if (!l || await one('SELECT 1 FROM outreach_log WHERE lead_id=$1 AND campaign=$2 AND step=$3', l.id, camp, step)) continue;
        const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: process.env.OUTREACH_FROM, to: [l.email], reply_to: process.env.OUTREACH_REPLY_TO || 'chillprostx@gmail.com', subject: clean(it.subject, 150), text: clean(it.body, 4000) + footer }), signal: AbortSignal.timeout(10000) }).catch(() => null);
        if (!r?.ok) { failed.push(l.id); continue; }
        await q("INSERT INTO outreach_log(lead_id,campaign,channel,step) VALUES($1,$2,'email_auto',$3)", l.id, camp, step);
        await q(`UPDATE leads SET stage=CASE WHEN stage='new' THEN 'contacted' ELSE stage END, notes=left(notes || $1, 4000), updated_at=now()::text WHERE id=$2`, `\n${new Date().toISOString().slice(0, 10)}: email ${step} sent automatically (${camp})`, l.id);
        sent++;
      }
      return json(200, { sent, failed, capped: (Array.isArray(b.items) ? b.items.length : 0) > items.length });
    }
    if (path === '/api/jobs' || path.startsWith('/api/jobs/')) { owner(user); return json(200, await jobs.route(path, req.method, b || {}, url, { event })); }
    if (path === '/api/deliver/done' && req.method === 'POST') {
      owner(user); const service = clean(b.service, 80) || fail(400, 'Service missing.'), business = clean(b.business, 160) || fail(400, 'Add the business name first.');
      const lead = b.lead_id ? await one('SELECT id,client_id FROM leads WHERE id=$1', Number(b.lead_id)) : await one("SELECT id,client_id FROM leads WHERE lower(name)=lower($1) ORDER BY id DESC LIMIT 1", business);
      if (lead) await q(`UPDATE leads SET notes=left(notes || $1, 4000), updated_at=now()::text WHERE id=$2`, `\n${new Date().toISOString().slice(0, 10)}: delivered ${service}`, lead.id);
      await event(lead?.client_id || null, 'delivered', `Delivered: ${service} for ${business}`, 0, 'owner');
      return json(200, { ok: true, lead_id: lead?.id || null });
    }
    if (path === '/api/campaign/due' && req.method === 'GET') {
      owner(user);
      return json(200, { due: await q(`SELECT o.campaign, o.step + 1 AS next_step, count(DISTINCT l.id)::int n FROM outreach_log o JOIN leads l ON l.id=o.lead_id
        WHERE l.stage='contacted' AND l.dnc=0 AND o.step < 3 AND o.created_at < now()-interval '3 days'
        AND NOT EXISTS (SELECT 1 FROM outreach_log o2 WHERE o2.lead_id=o.lead_id AND o2.campaign=o.campaign AND o2.step > o.step) GROUP BY 1,2 ORDER BY 3 DESC`) });
    }
    if (path === '/api/campaign/stats' && req.method === 'GET') { owner(user); return json(200, { stats: await q("SELECT campaign,step,count(*)::int n,max(created_at) last FROM outreach_log GROUP BY 1,2 ORDER BY 1,2") }); }
    if (path === '/api/payments' && req.method === 'GET') { owner(user); return json(200, { payments: await q('SELECT id,product,amount_cents,status,buyer_email,note,client_id,created_at FROM payments ORDER BY created_at DESC LIMIT 100'), partners: await q('SELECT * FROM partners ORDER BY id DESC LIMIT 200') }); }
    if (path === '/api/client/logo' && req.method === 'GET') {
      const id = Number(url.searchParams.get('id')); await requireClient(user, id);
      const c = await one('SELECT brand_logo FROM clients WHERE id=$1', id); const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/.exec(c?.brand_logo || '') || fail(404, 'No logo.');
      res.setHeader('Content-Type', m[1]); res.setHeader('Cache-Control', 'private, max-age=86400'); return res.status(200).send(Buffer.from(m[2], 'base64'));
    }
    // Ask Claude for leads: research, history, branded pack, save to hub (lib/lead-ask.js).
    if (path === '/api/leads/ask' || path.startsWith('/api/leads/ask/')) {
      owner(user);
      if (path === '/api/leads/ask' && req.method === 'GET') return json(200, await leadAsk.list());
      if (path === '/api/leads/ask' && req.method === 'POST') return json(200, await leadAsk.ask(user.id, clean(b.prompt, 2000) || fail(400, 'Tell Claude what leads you need.')));
      if (path === '/api/leads/ask/save' && req.method === 'POST') return json(200, await leadAsk.save(Number(b.id)));
      if (path === '/api/leads/ask/pack' && req.method === 'GET') {
        const r = await leadAsk.get(Number(url.searchParams.get('id'))); if (r?.status !== 'done') fail(404, 'Lead pack not found.');
        res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'private, no-store'); return res.status(200).send(leadAsk.packHtml(r));
      }
      fail(404, 'Not found.');
    }
    if (path === '/api/leads/version' && req.method === 'GET') { owner(user); return json(200, await one("SELECT count(*)||':'||coalesce(max(updated_at),'')||':'||coalesce(max(graded_at),'')||':'||floor(extract(epoch from now())/60) v FROM leads")); }
    if (path === '/api/leads' && req.method === 'GET') {
      owner(user); const [meta, list] = await Promise.all([hubMeta(), leadList(url.searchParams)]);
      const lead = url.searchParams.get('id') ? await one('SELECT * FROM leads WHERE id=$1', Number(url.searchParams.get('id'))) : null;
      return json(200, { ...meta, ...list, lead:lead?decoratedLead(lead):null });
    }
    if (path === '/api/lead/qualify' && req.method === 'POST') {
      owner(user);
      const l=await one('SELECT * FROM leads WHERE id=$1',Number(b.lead_id))||fail(404,'Lead not found.');
      const qualification=JSON.stringify(checked(()=>cleanQualification(b.qualification)));
      const contacts=Object.fromEntries(['contact_name','phone','email','address'].map(k=>[k,clean(b[k]??l[k],k==='address'?200:160)]));
      const quality=assessLead({...l,...contacts,qualification});
      await q('UPDATE leads SET qualification=$1,complete=$2,contact_name=$3,phone=$4,email=$5,address=$6,updated_at=now()::text WHERE id=$7',qualification,quality.complete?1:0,contacts.contact_name,contacts.phone,contacts.email,contacts.address,l.id);
      await runGrader('checklist');
      return json(200,{quality});
    }
    if(path==='/api/lead/research'&&req.method==='POST'){
      owner(user);const lead=await one('SELECT * FROM leads WHERE id=$1',Number(b.lead_id))||fail(404,'Lead not found.');
      const research=checked(()=>sanitizeResearch(b.research));const op=assessOpportunity({...lead,research});
      await q('UPDATE leads SET research=$1,research_ready=0,research_valid_until=NULL,updated_at=now()::text WHERE id=$2',JSON.stringify(research),lead.id);
      await runGrader('research');return json(200,{opportunity:assessOpportunity(await one('SELECT * FROM leads WHERE id=$1',lead.id))});
    }
    if (path === '/api/leads' && req.method === 'POST') {
      owner(user); const f = leadFields(b);
      if (await one('SELECT id FROM leads WHERE lower(name)=lower($1) AND phone=$2 AND kind=$3', f.name, f.phone, f.kind)) fail(409, 'That business is already in the hub.');
      const { id } = await one(`INSERT INTO leads(${COLS},stage) VALUES(${COLS.split(',').map((_, i) => '$' + (i + 1)).join(',')},$18) RETURNING id`, ...colVals(f), f.kind === 'job' ? 'available' : 'new');
      return json(200, { id });
    }
    if (path === '/api/lead/update' && req.method === 'POST') {
      owner(user); const l = await one('SELECT * FROM leads WHERE id=$1', Number(b.lead_id)) || fail(404, 'Lead not found.');
      const f = leadFields(b, l);
      let stage = l.stage, closed = l.closed_at, assigned = l.assigned_client, setup = l.setup_cents, monthly = l.monthly_cents;
      if (b.stage !== undefined) {
        const allowed = l.kind === 'job' ? JOB_STAGES : LEAD_STAGES.filter(s => s !== 'closed');
        if (!allowed.includes(b.stage)) fail(400, l.kind === 'job' ? 'Choose a lead status.' : 'Use "Mark closed" to close a sale.');
        stage = b.stage; if (l.stage === 'closed') closed = null;
      }
      if (b.assigned_client !== undefined) {
        assigned = Number(b.assigned_client) || null;
        if (assigned && !(await one('SELECT id FROM clients WHERE id=$1', assigned))) fail(400, 'Choose a customer.');
        if (l.kind === 'job' && assigned && stage === 'available') stage = 'assigned';
      }
      if (l.stage === 'closed' && b.setup !== undefined) { setup = dollarsToCents(b.setup); monthly = dollarsToCents(b.monthly); }
      if (l.kind === 'prospect') {
        let nextAt = l.next_at;
        if (b.next_at !== undefined) nextAt = cleanDate(b.next_at);
        if (stage !== l.stage) nextAt = [...OPEN_STAGES, 'lost'].includes(stage) ? nextFor(stage, b.next_at) : null;
        else if ([...OPEN_STAGES, 'lost'].includes(stage) && !nextAt) nextAt = nextFor(stage);
        const ref = b.referred_by !== undefined ? clean(b.referred_by, 120) : l.referred_by || '';
        const why = b.lost_reason !== undefined ? clean(b.lost_reason, 200) : l.lost_reason || '';
        await q('UPDATE leads SET next_at=$1,referred_by=$2,lost_reason=$3 WHERE id=$4', nextAt, ref, why, l.id);
        await logMove(l.id, l.stage, stage);
      }
      await q(`UPDATE leads SET ${COLS.split(',').map((c, i) => `${c}=$${i + 1}`).join(',')},stage=$18,closed_at=$19,assigned_client=$20,setup_cents=$21,monthly_cents=$22,updated_at=now()::text WHERE id=$23`,
        ...colVals(f), stage, closed, assigned, setup, monthly, l.id);
      if (l.stage === 'closed' && stage !== 'closed') await event(l.client_id, 'lead_reopened', `Sale reopened: ${l.name}`, 0, 'owner');
      await runGrader('edit', false); return json(200, { ok: true });
    }
    if (path === '/api/leads/due' && req.method === 'GET') {
      owner(user); const today = ctToday();
      const rows = await q(`SELECT id,name,stage,next_at,phone,address,contact_name,referred_by,lost_reason FROM leads WHERE kind='prospect' AND dnc=0 AND stage IN ('contacted','checked','interested','lost') AND next_at IS NOT NULL AND next_at<=$1 ORDER BY next_at,id LIMIT 60`, today);
      const { n } = await one("SELECT count(*)::int n FROM leads WHERE kind='prospect' AND dnc=0 AND stage IN ('contacted','checked','interested') AND next_at IS NULL");
      return json(200, { today, rows, no_date: n });
    }
    if (path === '/api/scorecard' && req.method === 'GET') {
      owner(user);
      const moves = await q("SELECT to_stage,count(DISTINCT lead_id)::int n FROM lead_moves WHERE at > now()-interval '7 days' GROUP BY 1");
      const m = k => moves.find(x => x.to_stage === k)?.n || 0;
      const cash = await one("SELECT coalesce(sum(amount_cents),0)::int c FROM payments WHERE created_at::timestamptz > now()-interval '7 days' AND status NOT IN ('FAILED','CANCELED','failed','canceled','refunded')");
      const open = await one("SELECT count(*) FILTER (WHERE next_at IS NULL)::int no_date, count(*) FILTER (WHERE next_at < $1)::int overdue, count(*)::int open FROM leads WHERE kind='prospect' AND dnc=0 AND stage IN ('contacted','checked','interested')", ctToday());
      const refs = await one("SELECT count(*)::int n, count(*) FILTER (WHERE stage='closed')::int won FROM leads WHERE kind='prospect' AND referred_by<>''");
      return json(200, { week: { met: m('contacted'), checks: m('checked'), offers: m('interested'), won: m('closed'), not_now: m('lost') }, cash_cents: cash.c, ...open, referred: refs.n, referred_won: refs.won,
        targets: { met: 45, checks: 13, offers: 11, won: 3, cash_cents: 45000, no_date: 0 } });
    }
    if (path === '/api/lead/close' && req.method === 'POST') {
      owner(user); const l = await one("SELECT * FROM leads WHERE id=$1 AND kind='prospect'", Number(b.lead_id)) || fail(404, 'Lead not found.');
      if (l.stage === 'closed') fail(409, 'This lead is already closed.');
      if(!String(l.phone||'').replace(/\D/g,'')&&!String(l.email||'').includes('@'))fail(409,'Add a phone or email for this customer before marking it won.');
      const plan = PLANS.find(p => p.id === b.plan) || fail(400, 'Pick what they are paying for.');
      if(plan.group==='retired')fail(409,'This offer is retired. Use current retail or an approved custom quote that honors an accepted agreement.');
      if(plan.id.endsWith('_subscription')&&b.fulfillment_capacity_verified!==true)fail(409,'Verify fulfillment capacity and written renewal / credit terms before a lead subscription.');
      const setup = plan.id === 'custom' ? dollarsToCents(b.setup) : plan.setup * 100;
      const monthly = plan.id === 'custom' ? dollarsToCents(b.monthly) : plan.monthly * 100;
      if (plan.founding) { const { n } = await one("SELECT count(*)::int n FROM leads WHERE stage='closed' AND plan=$1", plan.id); if (n >= plan.founding) fail(409, 'All founding spots for this plan are taken. Pick the standard price.'); }
      let client = l.client_id;
      if (b.create_account && !client) { client = (await one('INSERT INTO clients(name) VALUES($1) RETURNING id', l.name)).id; await event(client, 'client_created', `New account: ${l.name}`); }
      await q("UPDATE leads SET stage='closed',plan=$1,setup_cents=$2,monthly_cents=$3,client_id=$4,closed_at=now()::text,next_at=NULL,updated_at=now()::text WHERE id=$5", plan.id, setup, monthly, client, l.id);
      await logMove(l.id, l.stage, 'closed');
      const price = [setup ? money(setup / 100) + (monthly ? ' setup' : ' one-time') : '', monthly ? money(monthly / 100) + '/mo' : ''].filter(Boolean).join(' + ') || 'free';
      await event(client, 'lead_closed', `Closed: ${l.name} on ${plan.name} (${price})`, 1, 'owner');
      await runGrader('edit', false); return json(200, { client_id: client });
    }
    if (path === '/api/lead/delete' && req.method === 'POST') {
      owner(user); await q('DELETE FROM leads WHERE id=$1', Number(b.lead_id)); return json(200, { ok: true });
    }
    fail(404, 'Action not found.');
  } catch (e) {
    if (!e.status) console.error('[flowhq]', e.code || e.name, e.message);
    if (!res.headersSent) json(e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.' });
  }
}
