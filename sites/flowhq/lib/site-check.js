// Website check bot (owner playbook 2026-12-05): find businesses whose website is broken or outdated,
// with a specific, verifiable finding to open the call with. Read-only GET of the public homepage. Contacts nobody.
const PLACEHOLDER = /(domain (is )?for sale|buy this domain|this domain (has been|is) (registered|parked)|parked (free|domain)|account (has been )?suspended|website (is )?(coming soon|under construction)|site not found|default web page|index of \/)/i;
const FREE_HOST = /(wixsite\.com|business\.site|godaddysites\.com|square\.site|weebly\.com|sites\.google\.com|carrd\.co|webnode)/i;
const SOCIAL = /(facebook\.com|fb\.com|instagram\.com|linktr\.ee|yelp\.com|nextdoor\.com)/i;

// Pure judgment so it can be tested without the network.
export function judgeSite({ url, finalUrl = url, status = 0, html = '', error = '' }, year = new Date().getFullYear()) {
  const broken = [], dated = [];
  if (SOCIAL.test(url)) return { status: 'outdated', finding: 'Only a social media page is listed as their website, no real site.' };
  if (error) broken.push(`their website (${hostOf(url)}) did not load: ${error}`);
  else if (status >= 400) broken.push(`their website (${hostOf(url)}) shows an error page (code ${status})`);
  else if (PLACEHOLDER.test(html.slice(0, 20000))) broken.push(`their website (${hostOf(url)}) shows a placeholder, parked or suspended page`);
  if (!broken.length) {
    if (FREE_HOST.test(finalUrl)) dated.push('it is a free builder page');
    if (/^http:\/\//i.test(finalUrl)) dated.push('it has no secure https lock');
    if (!/<meta[^>]+name=["']?viewport/i.test(html)) dated.push('it is not built for phones');
    const years = [...html.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?((?:19|20)\d{2})/gi)].map(m => Number(m[1])).filter(y => y <= year);
    if (years.length && Math.max(...years) <= year - 3) dated.push(`the footer still says © ${Math.max(...years)}`);
    const text = html.replace(/<[^>]+>/g, ' ');
    if (!/href=["']?tel:/i.test(html) && !/\(?\b[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/.test(text)) dated.push('there is no phone number on the homepage');
    if (!/<form|book|schedule|request (a )?(quote|estimate|service)|get a quote/i.test(html)) dated.push('there is no way to request a quote or book online');
  }
  if (broken.length) return { status: 'broken', finding: cap(broken.join('; ')) + '.' };
  if (dated.length) return { status: 'outdated', finding: `Their website works, but ${dated.slice(0, 3).join(', ')}.` };
  return { status: 'ok', finding: 'Website loads, works on phones and looks current.' };
}
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

async function fetchSite(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (FlowBuilt website check)', accept: 'text/html' }, signal: AbortSignal.timeout(10000) });
    const html = (await res.text()).slice(0, 300000);
    return { url, finalUrl: res.url || url, status: res.status, html };
  } catch (e) {
    const c = e.cause?.code || e.name || 'error';
    const why = /ENOTFOUND|EAI_AGAIN/.test(c) ? 'the address does not exist' : /Timeout|ABORT/i.test(c) ? 'it timed out' : /CERT|SSL|TLS/i.test(c) ? 'its security certificate is broken' : /ECONNREFUSED|ECONNRESET/.test(c) ? 'the server refused the connection' : 'it could not be reached';
    return { url, error: why };
  }
}

export async function checkSites(leads, concurrency = 8) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (i < leads.length) { const l = leads[i++]; const url = /^https?:\/\//i.test(l.website) ? l.website : 'https://' + l.website; const r = await fetchSite(url); out.push({ id: l.id, ...judgeSite(r), ...(r.html ? extractContacts(r.html, r.finalUrl || url) : { phone: '', email: '' }) }); }
  }));
  return out;
}

// Pull a phone number and email from a business's own homepage (public contact details they publish).
const BAD_EMAIL = /(example\.|sentry|wixpress|godaddy|domain|\.png|\.jpg|\.gif|\.webp|@2x|your(email|name)|email@|name@|user@|johnsmith@|johndoe@|test@|^impallari@|@qq\.com$|@mysite\.|@yoursite\.|@company\.)/i;
// Only trust an email the business itself publishes: one on its own domain, or one in a mailto: link.
// Emails buried in page text or code (font credits, theme authors, placeholders) are skipped: one of those
// once sent an outreach email to a font designer instead of an HVAC company.
const host = u => { try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
export function extractContacts(html = '', site = '') {
  const tel = /href=["']?tel:([+\d().\s-]{10,20})/i.exec(html)?.[1];
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const raw = tel || /\(?\b([2-9]\d{2})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b/.exec(text)?.[0] || '';
  const d = raw.replace(/\D/g, '').slice(-10);
  const phone = /^[2-9]\d{9}$/.test(d) ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '';
  const own = host(site);
  const mailto = [...html.matchAll(/mailto:([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi)].map(m => m[1].toLowerCase());
  const onSite = own ? [...text.matchAll(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi)].map(m => m[1].toLowerCase()).filter(e => e.split('@')[1].replace(/^www\./, '') === own) : [];
  const emails = [...onSite, ...mailto].filter(e => !BAD_EMAIL.test(e));
  return { phone, email: emails[0] || '' };
}

// Guess a business's website from its name (no search engine needed): try likely .com/.net domains and keep
// the first live page that actually names the business. Misses are fine; a miss means "no website found".
const STOP = new Set(['llc', 'inc', 'co', 'corp', 'company', 'the', 'and', 'of', 'services', 'service', 'ltd', 'lp', 'pllc', 'dba', 'tx', 'texas', 'san', 'antonio', 'sa']);
export function domainGuesses(name) {
  const words = String(name).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const core = words.filter(w => !STOP.has(w));
  if (!core.length) return [];
  const a = core.join(''), b = words.filter(w => !['llc', 'inc', 'corp', 'ltd', 'lp', 'pllc', 'dba', 'the'].includes(w)).join('');
  const bases = [...new Set([a, b, a + 'sa', a + 'tx', a + 'satx'])].filter(x => x.length >= 5 && x.length <= 40);
  return bases.flatMap(x => [x + '.com', x + '.net']).slice(0, 8);
}
export function pageNamesBusiness(html, name) {
  const core = String(name).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
  const page = html.slice(0, 60000).toLowerCase();
  const hits = core.filter(w => page.includes(w)).length;
  return core.length ? hits >= Math.min(2, core.length) : false;
}
const FREE_MAIL = /@(gmail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|att|sbcglobal|comcast|proton|protonmail|gmx|mail|zoho|yandex)\./i;
export const emailDomain = email => (!email || FREE_MAIL.test(email) || !email.includes('@')) ? '' : email.split('@')[1].toLowerCase();
export async function findWebsite(name, email = '') {
  const own = emailDomain(email);
  for (const host of [...(own ? [own, 'www.' + own] : []), ...domainGuesses(name)]) {
    const r = await fetchSite('https://' + host);
    if (r.error || r.status >= 400 || PLACEHOLDER.test(r.html.slice(0, 20000))) continue;
    if (host.replace(/^www\./, '') === own || pageNamesBusiness(r.html, name)) return r.finalUrl || 'https://' + host;
  }
  return '';
}
export async function findWebsites(leads, concurrency = 6) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => { while (i < leads.length) { const l = leads[i++]; out.push({ id: l.id, website: await findWebsite(l.name, l.email) }); } }));
  return out;
}
