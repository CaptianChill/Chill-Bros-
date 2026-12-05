// FlowHQ lead bots (owner request 2026-12-05: "load them up, use all our bots").
// Ported from the Chill Pros leadbiz bots so FlowHQ can fill its own Lead Hub.
// Only free public sources, and only contact details those sources publish:
//  - licenses: Texas license lists (TDLR electricians + sign companies, TSBPE master plumbers), San Antonio area counties
//  - map: OpenStreetMap local service businesses (ODbL) with a published phone or email
// No Google Places content is stored (see Chill Pros lib/chillbros/google-places.ts). Nothing here contacts anyone.

const COUNTIES = ['BEXAR', 'COMAL', 'GUADALUPE', 'KENDALL', 'MEDINA', 'WILSON'];
const TDLR_TYPES = { 'Electrical Contractor': 'electrical', 'Electrical Sign Contractor': 'signs' };
const SA_BBOX = '(29.20,-98.80,29.75,-98.20)';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

export const fmtPhone = p => { const d = String(p ?? '').replace(/\D/g, '').slice(-10); return /^[2-9]\d{9}$/.test(d) ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : ''; };
const title = s => String(s || '').toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\b(Llc|Inc|Lp|Ltd|Co|Hvac|Ac|Tx)\b/g, m => m.toUpperCase());

export function parseCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.some(v => v !== '')) rows.push(row); row = []; }
    else field += c;
  }
  if (field || row.length) { row.push(field); if (row.some(v => v !== '')) rows.push(row); }
  const [head, ...body] = rows; if (!head) return [];
  const keys = head.map(h => h.trim());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, String(r[i] ?? '').trim()])));
}

const summaryFor = (board, license) => `${board} license ${license}, current. Website not checked yet: look them up before you call.`;

export function tdlrRows(list) {
  return list.map(r => ({ trade: TDLR_TYPES[r.license_type], name: String(r.business_name || '').trim(), phone: fmtPhone(r.business_telephone || r.owner_telephone), license: String(r.license_number || '').trim(),
    address: [r.business_address_line1, r.business_city_state_zip].filter(Boolean).join(', ') }))
    .filter(b => b.trade && b.name && b.phone && b.license)
    .map(b => ({ kind: 'prospect', source_ref: `tdlr-${b.license}`, name: title(b.name), trade: b.trade, category: 'Other trades', phone: b.phone, address: title(b.address),
      summary: summaryFor('Texas TDLR ' + (b.trade === 'signs' ? 'electrical sign contractor' : 'electrical contractor'), b.license), source: 'https://www.tdlr.texas.gov/LicenseSearch/', lane: 'no_site', need: 'website' }));
}

export function plumberRows(rows) {
  return rows.filter(r => r.LIC_STATUS === 'Current' && COUNTIES.includes(String(r.COUNTY).toUpperCase()) && r.PLUMB_COMPANY && fmtPhone(r.PHONE))
    .map(r => ({ kind: 'prospect', source_ref: `tsbpe-RMP-${r.LICENSE_NBR}`, name: title(r.PLUMB_COMPANY), trade: 'plumbing', category: 'Other trades', phone: fmtPhone(r.PHONE),
      contact_name: title([r.FIRST_NAME, r.LAST_NAME].filter(Boolean).join(' ')), address: title([r.ADDR1, [r.CITY, r.ZIP].filter(Boolean).join(' ')].filter(Boolean).join(', ')),
      summary: summaryFor('Texas TSBPE responsible master plumber', 'RMP-' + r.LICENSE_NBR), source: 'https://tsbpe.texas.gov/license-lookup/', lane: 'no_site', need: 'website' }));
}

async function getText(url, ms = 25000) {
  const res = await fetch(url, { headers: { 'user-agent': 'FlowHQ lead bot (public license lists)' }, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
  return res.text();
}

export async function licenseBot() {
  const rows = [], failed = [];
  try {
    const where = `business_county in (${COUNTIES.map(c => `'${c}'`).join(',')}) AND license_type in (${Object.keys(TDLR_TYPES).map(t => `'${t}'`).join(',')})`;
    const url = `https://data.texas.gov/resource/7358-krk7.json?$select=business_name,license_type,owner_telephone,business_telephone,business_address_line1,business_city_state_zip,license_number&$where=${encodeURIComponent(where)}&$limit=5000`;
    rows.push(...tdlrRows(JSON.parse(await getText(url))));
  } catch (e) { failed.push('tdlr: ' + e.message); }
  try { rows.push(...plumberRows(parseCsv(await getText('https://tsbpe.texas.gov/download-csv/RMP/')))); } catch (e) { failed.push('tsbpe: ' + e.message); }
  return { source: 'tx_licenses', rows: dedupeByPhone(rows), failed };
}

// Local service businesses on the free map. A website tag tells us they have a site (software fit); no tag means check it.
const SERVICE = '^(plumber|electrician|hvac|roofer|painter|carpenter|gardener|landscaper|builder|tiler|floorer|glaziery|handyman|locksmith|cleaning|pest_control|window_construction|plasterer|stonemason|metal_construction|signmaker|photographer|caterer|upholsterer|tailor)$';
const SHOPS = '^(car_repair|tyres|motorcycle_repair|car_parts|hairdresser|beauty|pet_grooming|dry_cleaning|laundry|locksmith|appliance|massage|tattoo|bicycle)$';
export const mapQuery = `[out:json][timeout:50];(nwr["craft"~"${SERVICE}"]${SA_BBOX};nwr["shop"~"${SHOPS}"]${SA_BBOX};nwr["office"~"^(estate_agent|insurance|accountant|lawyer)$"]${SA_BBOX};nwr["healthcare"~"^(dentist|physiotherapist)$"]${SA_BBOX};);out tags center 4000;`;
const CHAIN = /(jiffy lube|firestone|discount tire|midas|meineke|pep boys|autozone|o'?reilly|great clips|supercuts|sport clips|valvoline|take 5|christian brothers|walmart|h-?e-?b|state farm|allstate|farmers insurance)/i;

export function mapRows(elements) {
  return elements.map(el => {
    const t = el.tags || {};
    const phone = fmtPhone(t.phone || t['contact:phone']);
    const email = String(t.email || t['contact:email'] || '').trim().toLowerCase();
    const website = String(t.website || t['contact:website'] || '').trim();
    if (!t.name || CHAIN.test(t.name) || t.brand || (!phone && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email))) return null;
    const kind = t.craft || t.shop || t.office || t.healthcare;
    const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
    return { kind: 'prospect', source_ref: `osm-${el.type}-${el.id}`, name: String(t.name).slice(0, 160), trade: kind.replace(/_/g, ' '),
      category: /car_|tyres|motorcycle/.test(kind) ? 'Auto' : 'Other trades', phone, email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : '',
      address: [street, t['addr:city']].filter(Boolean).join(', '), website: website ? (/^https?:\/\//i.test(website) ? website : 'https://' + website) : '',
      summary: website ? 'Listed on OpenStreetMap with its own website.' : 'Listed on OpenStreetMap with no website on the listing. Check before you call.',
      source: `https://www.openstreetmap.org/${el.type}/${el.id}`, lane: website ? 'leads' : 'no_site', need: website ? 'leads' : 'website' };
  }).filter(Boolean);
}

export async function mapBot() {
  const failed = [];
  for (const endpoint of OVERPASS) {
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': 'FlowHQ lead bot (read-only business map search)' },
        body: new URLSearchParams({ data: mapQuery }), signal: AbortSignal.timeout(40000) });
      if (!res.ok) { failed.push(`${new URL(endpoint).hostname} ${res.status}`); continue; }
      const payload = await res.json();
      if (!Array.isArray(payload.elements)) { failed.push(`${new URL(endpoint).hostname} bad payload`); continue; }
      return { source: 'osm_trades', rows: dedupeByPhone(mapRows(payload.elements)), failed };
    } catch (e) { failed.push(`${new URL(endpoint).hostname} ${e.name || 'error'}`); }
  }
  return { source: 'osm_trades', rows: [], failed };
}

function dedupeByPhone(rows) {
  const seen = new Set();
  return rows.filter(r => { const k = r.phone ? r.phone.replace(/\D/g, '') : r.source_ref; return seen.has(k) ? false : (seen.add(k), true); });
}
