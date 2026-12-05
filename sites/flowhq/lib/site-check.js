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
    const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (FlowHQ website check)', accept: 'text/html' }, signal: AbortSignal.timeout(10000) });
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
    while (i < leads.length) { const l = leads[i++]; const url = /^https?:\/\//i.test(l.website) ? l.website : 'https://' + l.website; out.push({ id: l.id, ...judgeSite(await fetchSite(url)) }); }
  }));
  return out;
}
