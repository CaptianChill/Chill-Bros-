// FlowBuilt lead bots (owner request 2026-12-05: "load them up, use all our bots").
// Ported from the Chill Pros leadbiz bots so FlowBuilt can fill its own Lead Hub.
// Only free public sources, and only contact details those sources publish:
//  - licenses: Texas license lists (TDLR electricians + sign companies, TSBPE master plumbers), San Antonio area counties
//  - map: OpenStreetMap local service businesses (ODbL) with a published phone or email
// No Google Places content is stored (see Chill Pros lib/chillbros/google-places.ts). Nothing here contacts anyone.

const COUNTIES = ['BEXAR', 'COMAL', 'GUADALUPE', 'KENDALL', 'MEDINA', 'WILSON'];
const TDLR_TYPES = { 'Electrical Contractor': 'electrical', 'Electrical Sign Contractor': 'signs' };
const SA_BBOX = '(29.20,-98.80,29.75,-98.20)';
// Markets the map bot can search (owner playbook: start in San Antonio, then Houston, Dallas, Austin, Phoenix).
export const MARKETS = { san_antonio: ['San Antonio, TX', SA_BBOX], houston: ['Houston, TX', '(29.52,-95.80,30.11,-95.01)'], dallas: ['Dallas–Fort Worth, TX', '(32.55,-97.55,33.10,-96.55)'], austin: ['Austin, TX', '(30.10,-97.95,30.55,-97.55)'], phoenix: ['Phoenix, AZ', '(33.20,-112.40,33.80,-111.60)'] };
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.osm.jp/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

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
  const res = await fetch(url, { headers: { 'user-agent': 'FlowBuilt lead bot (public license lists)' }, signal: AbortSignal.timeout(ms) });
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

// New businesses: Texas Comptroller sales tax permits issued in the last 180 days, in the trades FlowBuilt serves.
// Name + address + industry + opening date (no phone: the website finder and website check fill contacts in).
export const PERMIT_NAICS = { '488410': ['Towing', 'Auto'], '811111': ['Auto repair', 'Auto'], '811114': ['Auto repair', 'Auto'], '811118': ['Auto repair', 'Auto'], '811121': ['Auto body', 'Auto'],
  '811122': ['Auto glass', 'Auto'], '811192': ['Auto detailing', 'Auto'], '811198': ['Auto service', 'Auto'], '238220': ['HVAC / plumbing', 'HVAC'], '238210': ['Electrical', 'Other trades'],
  '238160': ['Roofing', 'Other trades'], '561730': ['Landscaping', 'Other trades'], '561720': ['Cleaning', 'Other trades'], '561740': ['Carpet cleaning', 'Other trades'],
  '811412': ['Appliance repair', 'Other trades'], '238320': ['Painting', 'Other trades'], '561710': ['Pest control', 'Other trades'], '238290': ['Building equipment', 'Other trades'] };
const PERMIT_COUNTIES = ['015']; // Comptroller county code 015 = Bexar
export function permitRows(list) {
  return list.map(r => {
    const naics = String(r.outlet_naics_code || ''), kind = PERMIT_NAICS[naics];
    const name = title(r.outlet_name || r.taxpayer_name).replace(/\s+/g, ' ').trim();
    if (!kind || !name || CHAIN.test(name)) return null;
    const opened = String(r.outlet_first_sales_date || r.outlet_permit_issue_date || '').slice(0, 10);
    return { kind: 'prospect', source_ref: `txcpa-${r.taxpayer_number}-${r.outlet_number}`, name: name.slice(0, 160), trade: kind[0], category: kind[1], phone: '', email: '',
      address: [title(r.outlet_address), title(r.outlet_city), r.outlet_zip_code].filter(Boolean).join(', '),
      summary: `Newly opened ${kind[0].toLowerCase()} business. Texas sales tax permit issued ${String(r.outlet_permit_issue_date).slice(0, 10)}${opened ? ', first sales ' + opened : ''}.`,
      signal_at: opened || null, source: 'Texas Comptroller sales tax permits', lane: 'new', need: 'website', verified: 0 };
  }).filter(Boolean);
}
export async function permitsBot(days = 180) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const where = `outlet_county_code in (${PERMIT_COUNTIES.map(c => `'${c}'`).join(',')}) AND outlet_permit_issue_date > '${since}' AND outlet_naics_code in (${Object.keys(PERMIT_NAICS).map(n => `'${n}'`).join(',')})`;
  try {
    const list = JSON.parse(await getText(`https://data.texas.gov/resource/jrea-zgmq.json?$where=${encodeURIComponent(where)}&$order=outlet_permit_issue_date DESC&$limit=3000`));
    return { source: 'tx_new_business', rows: permitRows(list), failed: [] };
  } catch (e) { return { source: 'tx_new_business', rows: [], failed: ['comptroller: ' + e.message] }; }
}

// Local service businesses on the free map. A website tag tells us they have a site (software fit); no tag means check it.
const SERVICE = '^(plumber|electrician|hvac|roofer|painter|carpenter|gardener|landscaper|builder|tiler|floorer|glaziery|handyman|locksmith|cleaning|pest_control|window_construction|plasterer|stonemason|metal_construction|signmaker|photographer|caterer|upholsterer|tailor)$';
const SHOPS = '^(car_repair|tyres|motorcycle_repair|car_parts|hairdresser|beauty|pet_grooming|dry_cleaning|laundry|locksmith|appliance|massage|tattoo|bicycle)$';
// Priority trades first (towing, HVAC, auto, mobile mechanics) are matched by name too, since the map rarely tags them.
export const mapQuery = (bbox = SA_BBOX) => `[out:json][timeout:25];(nwr["craft"~"${SERVICE}"]${bbox};nwr["shop"~"${SHOPS}"]${bbox};nwr["office"~"^(estate_agent|insurance|accountant|lawyer)$"]${bbox};);out tags center 3000;`;
const CHAIN = /(jiffy lube|firestone|discount tire|midas|meineke|pep boys|autozone|o'?reilly|great clips|supercuts|sport clips|valvoline|take 5|christian brothers|walmart|h-?e-?b|state farm|allstate|farmers insurance)/i;

export function mapRows(elements) {
  return elements.map(el => {
    const t = el.tags || {};
    const phone = fmtPhone(t.phone || t['contact:phone']);
    const email = String(t.email || t['contact:email'] || '').trim().toLowerCase();
    const website = String(t.website || t['contact:website'] || '').trim();
    if (!t.name || CHAIN.test(t.name) || t.brand || (!phone && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email))) return null;
    const nm = String(t.name).toLowerCase();
    const kind = t.craft || t.shop || t.office || t.healthcare || (/tow|wrecker|roadside/.test(nm) ? 'towing' : /mechanic|auto repair/.test(nm) ? 'car_repair' : /detail/.test(nm) ? 'auto detailing' : /air|hvac|heating/.test(nm) ? 'hvac' : 'service');
    const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
    return { kind: 'prospect', source_ref: `osm-${el.type}-${el.id}`, name: String(t.name).slice(0, 160), trade: kind.replace(/_/g, ' '),
      category: /car_|tyres|motorcycle|towing|auto/.test(kind) ? 'Auto' : kind === 'hvac' ? 'HVAC' : 'Other trades', phone, email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : '',
      address: [street, t['addr:city']].filter(Boolean).join(', '), website: website ? (/^https?:\/\//i.test(website) ? website : 'https://' + website) : '',
      summary: website ? 'Listed on OpenStreetMap with its own website.' : 'Listed on OpenStreetMap with no website on the listing. Check before you call.',
      source: `https://www.openstreetmap.org/${el.type}/${el.id}`, lane: website ? 'leads' : 'no_site', need: website ? 'leads' : 'website' };
  }).filter(Boolean);
}

export async function mapBot(markets = ['san_antonio']) {
  const failed = [], rows = [];
  const tiles = bbox => { const [a, b, c, d] = bbox.slice(1, -1).split(',').map(Number), my = (a + c) / 2, mx = (b + d) / 2;
    return [[a, b, my, mx], [a, mx, my, d], [my, b, c, mx], [my, mx, c, d]].map(t => `(${t.map(n => n.toFixed(3)).join(',')})`); };
  outer: for (const m of markets.filter(k => MARKETS[k])) for (const tile of tiles(MARKETS[m][1])) {
    let done = false;
    for (const endpoint of OVERPASS) {
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': 'FlowBuilt lead bot (read-only business map search)' },
          body: new URLSearchParams({ data: mapQuery(tile) }), signal: AbortSignal.timeout(20000) });
        const text = await res.text();
        if (!res.ok || !text.trim().startsWith('{')) { failed.push(`${m}: ${new URL(endpoint).hostname} busy (${res.status})`); continue; }
        const payload = JSON.parse(text);
        if (!Array.isArray(payload.elements)) { failed.push(`${m}: ${new URL(endpoint).hostname} bad payload`); continue; }
        rows.push(...mapRows(payload.elements).map(r => ({ ...r, summary: r.summary + ` Market: ${MARKETS[m][0]}.` }))); done = true; break;
      } catch (e) { failed.push(`${m}: ${new URL(endpoint).hostname} ${e.name || 'error'}`); }
    }
    if (!done) { failed.push(`${m}: the public map servers are busy right now. Try the map bot again later.`); break outer; }
  }
  return { source: 'osm_trades', rows: dedupeByPhone(rows), failed };
}

function dedupeByPhone(rows) {
  const seen = new Set();
  return rows.filter(r => { const k = r.phone ? r.phone.replace(/\D/g, '') : r.source_ref; return seen.has(k) ? false : (seen.add(k), true); });
}
