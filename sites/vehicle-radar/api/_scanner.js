// Vehicle Radar lead scanner: finds businesses around a shop that buy PPF, wraps,
// vinyl graphics, tint or collision work, or that can refer that work.
// Source: OpenStreetMap via the public Overpass API (ODbL, attribution in every card).
// No Google Places (its terms forbid storing or reselling Places content).
// Discovery only: every card lands as owner_status 'new' for review before outreach.

export const SCANNER_NAME = 'Vehicle Radar scanner';

// V Performance USA, 13850 O'Connor Rd Ste 102, San Antonio TX 78233.
export const DEFAULT_ORIGIN = { name: 'V Performance', lat: 29.5678, lon: -98.3846 };
export const DEFAULT_RADIUS_M = 25000;

// Shop address -> map point, through OpenStreetMap's Nominatim (one lookup, saved on the shop afterwards).
export async function geocode(address, { fetchImpl = fetch } = {}) {
  const q = String(address || '').replace(/\s+/g, ' ').trim();
  if (q.length < 6) return null;
  const r = await fetchImpl('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&addressdetails=1&q=' + encodeURIComponent(q), {
    headers: { 'user-agent': 'BookedUpProspectFinder/1.0 (shop address lookup)', accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) return null;
  const [hit] = await r.json();
  const lat = Number(hit?.lat), lon = Number(hit?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const a = hit.address || {};
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, city: a.city || a.town || a.village || a.suburb || '' };
}

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// Shops that sell the same work. Never pitch them as customers.
// Weak fits that OSM tags as property/office but rarely run branded vehicles.
const WEAK = /\b(apartments?|leasing office|condos?|residences|lofts|village|place)\b/i;
const COMPETITOR = /\b(wrap|wraps|wrapping|tint|tinting|ppf|paint protection|vinyl|graphics|sign|signs|ceramic coat|detail(ing)?|v performance)\b/i;
const LUXURY = /\b(porsche|ferrari|lamborghini|mclaren|bentley|rolls|aston|maserati|bmw|mercedes|audi|lexus|tesla|rivian|lucid|land rover|range rover|jaguar|genesis|cadillac|lincoln|infiniti|acura|corvette|alfa romeo|volvo|polestar|mini)\b/i;
const TRUCK = /\b(ford|chevrolet|chevy|gmc|ram|dodge|jeep|toyota|nissan|truck|trucks)\b/i;

// segment: who they are to the shop. Each rule: test(tags, name) -> profile.
const RULES = [
  {
    id: 'dealer_luxury', test: (t, n) => t.shop === 'car' && LUXURY.test(`${n} ${t.brand || ''}`),
    type: 'Dealership (luxury/EV)', need: 'PPF + ceramic add-on program', service: 'PPF', base: 86,
    why: ['Luxury and EV buyers are the core PPF market; dealers sell PPF as an F&I add-on.', 'Every new delivery is a chance to install before the car leaves the lot.'],
    pitch: ['Dealer program: wholesale PPF front-end and full-body pricing, written turnaround and warranty.', 'Free demo install on one showroom car so sales staff can show it.'],
    value: 'Recurring: 5 to 20 installs a month at wholesale. Typical PPF front end retails $1,500 to $2,500.',
  },
  {
    id: 'dealer', test: (t) => t.shop === 'car',
    type: 'Dealership', need: 'PPF/tint add-on program + lot vehicle graphics', service: 'PPF + Vinyl', base: 72,
    why: ['Dealers resell protection packages and need fast, reliable installers.', 'Used-car lots also buy recon work: scratch repair, bumper refinish, tint.'],
    pitch: ['Simple dealer menu with fixed wholesale prices and pickup/drop-off.', 'Collision and bumper refinish for recon before resale.'],
    value: 'Recurring wholesale volume plus recon/body work.',
  },
  {
    id: 'powersports', test: (t) => ['motorcycle', 'caravan', 'boat', 'atv', 'snowmobile'].includes(t.shop),
    type: 'Powersports / RV / boat dealer', need: 'PPF + graphics kits', service: 'PPF + Vinyl', base: 68,
    why: ['Bikes, RVs and boats get custom graphics and paint protection.', 'Dealers want an installer to refer buyers to or bundle in the sale.'],
    pitch: ['Graphics kits, wraps and PPF for units on the floor and for buyers.'],
    value: 'Mixed: retail referrals plus occasional fleet/floor units.',
  },
  {
    id: 'rental', test: (t) => ['car_rental', 'truck_rental', 'van_rental'].includes(t.amenity) || t.shop === 'truck_rental',
    type: 'Rental / fleet', need: 'Fleet branding + damage repair', service: 'Fleet branding', base: 70,
    why: ['Rental fleets need branding, decal replacement and fast cosmetic repair between renters.'],
    pitch: ['Fleet decal and wrap pricing per vehicle, plus quick-turn bumper and scratch repair.'],
    value: 'Recurring fleet work.',
  },
  {
    id: 'fleet_trade', test: (t) => ['plumber', 'electrician', 'hvac', 'roofer', 'gardener', 'landscaper', 'builder', 'carpenter', 'painter', 'glaziery', 'pest_control', 'window_construction', 'insulation', 'tiler', 'flooring', 'cleaning', 'locksmith', 'handyman', 'stonemason', 'scaffolder', 'plasterer'].includes(t.craft)
      || ['construction_company', 'moving_company', 'security', 'courier', 'logistics', 'property_management', 'company', 'pest_control', 'cleaning', 'it'].includes(t.office)
      || t.amenity === 'courier',
    type: 'Service fleet (trucks/vans)', need: 'Fleet wraps + logo/DOT decals', service: 'Fleet branding', base: 66,
    why: ['Service companies run branded trucks and vans; a wrapped truck is rolling advertising.', 'Need DOT/logo decals on every new vehicle they add.'],
    pitch: ['Per-vehicle fleet pricing: logo + lettering, partial wrap, full wrap.', 'Same look on every truck; reorder decals any time from the saved design.'],
    value: 'Project: $400 to $900 per truck for lettering, $2,500 to $4,500 for a full wrap; repeat as fleet grows.',
  },
  {
    id: 'towing', test: (t, n) => /tow(ing)?|wrecker|roadside/i.test(n) || t['service:vehicle:towing'] === 'yes',
    type: 'Towing / wrecker', need: 'Collision referrals + truck graphics', service: 'Body shop + Vinyl', base: 70,
    why: ['Tow operators decide where wrecked cars go; a referral relationship feeds the body shop.', 'Tow trucks are branded and need decals and DOT numbers.'],
    pitch: ['Referral arrangement for collision tows to the shop.', 'Tow truck lettering and wraps.'],
    value: 'Recurring collision jobs ($1,500 to $6,000 each) plus truck graphics.',
  },
  {
    id: 'insurance', test: (t) => t.office === 'insurance',
    type: 'Insurance agency (referral)', need: 'Collision repair referrals', service: 'Body shop', base: 60,
    why: ['Local agents get asked "where should I take my car?" after every claim.'],
    pitch: ['Be the agent\'s go-to local body shop: fast estimates, works with all carriers, keeps the client happy.'],
    value: 'Referral source for collision jobs.',
  },
  {
    id: 'repair_partner', test: (t) => ['car_repair', 'tyres', 'car_parts'].includes(t.shop) || t.amenity === 'car_wash',
    type: 'Repair / tire / wash shop (referral)', need: 'Referral partner for PPF, wraps and paint', service: 'PPF + Vinyl', base: 56,
    why: ['Mechanics, tire shops and washes see enthusiast cars every day but do not offer PPF, wraps or paint.'],
    pitch: ['Two-way referral: they send PPF/wrap/body customers, V Performance sends mechanical work back.'],
    value: 'Steady retail referrals.',
  },
  {
    id: 'fleet_other', test: (t) => t.amenity === 'driving_school' || t.amenity === 'taxi' || t.office === 'taxi' || t.amenity === 'ambulance_station' || t.shop === 'funeral_directors' || t.office === 'estate_agent',
    type: 'Branded vehicles', need: 'Vehicle branding', service: 'Fleet branding', base: 58,
    why: ['Runs vehicles that carry its name around town.'],
    pitch: ['Logo, lettering or partial wrap per vehicle.'],
    value: 'Project work, repeat as vehicles are added.',
  },
];

export function overpassQuery(origin = DEFAULT_ORIGIN, radiusM = DEFAULT_RADIUS_M) {
  const a = `around:${Math.round(radiusM)},${origin.lat},${origin.lon}`;
  const crafts = 'plumber|electrician|hvac|roofer|gardener|landscaper|builder|carpenter|painter|glaziery|pest_control|window_construction|insulation|tiler|flooring|cleaning|locksmith|handyman';
  const offices = 'construction_company|moving_company|security|courier|logistics|property_management|insurance|pest_control|cleaning|taxi';
  return `[out:json][timeout:60];(
nwr["shop"~"^(car|motorcycle|caravan|boat|atv|truck_rental|car_repair|tyres)$"](${a});
nwr["amenity"~"^(car_rental|truck_rental|van_rental|car_wash|driving_school|courier)$"](${a});
nwr["craft"~"^(${crafts})$"](${a});
nwr["office"~"^(${offices})$"](${a});
);out tags center;`;
}

export function haversineKm(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const nameKey = (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|of|llc|inc|co|ltd|corp)\b/g, ' ').replace(/\s+/g, ' ').trim();

export function classify(tags = {}) {
  const name = (tags.name || '').trim();
  if (!name || name.length < 3) return null;
  if (COMPETITOR.test(name) || COMPETITOR.test(tags.description || '')) return null;
  if (tags.disused || tags['disused:shop'] || tags.abandoned) return null;
  if (WEAK.test(name) && (tags.office === 'property_management' || !tags.shop)) return null;
  if (tags.shop === 'car' && /\b(electric|parts|audio|glass|stereo|upholstery)\b/i.test(name)) return null;
  // Order matters: towing before generic repair, luxury dealer before dealer.
  const order = ['dealer_luxury', 'dealer', 'powersports', 'rental', 'towing', 'fleet_trade', 'insurance', 'repair_partner', 'fleet_other'];
  for (const id of order) {
    const rule = RULES.find((r) => r.id === id);
    if (rule.test(tags, name)) return rule;
  }
  return null;
}

function addressOf(t) {
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
  const loc = [t['addr:city'], t['addr:state'], t['addr:postcode']].filter(Boolean).join(', ');
  return [street, loc].filter(Boolean).join(', ');
}

// One OSM element -> a prospects row (or null when it is not a fit).
export function prospectFrom(element, origin = DEFAULT_ORIGIN) {
  const t = element?.tags || {};
  const rule = classify(t);
  if (!rule) return null;
  const name = t.name.trim().slice(0, 160);
  const lat = element.lat ?? element.center?.lat, lon = element.lon ?? element.center?.lon;
  const km = Number.isFinite(lat) && Number.isFinite(lon) ? haversineKm(origin, { lat, lon }) : null;
  const phone = t.phone || t['contact:phone'] || '';
  const website = t.website || t['contact:website'] || '';
  const email = t.email || t['contact:email'] || '';
  const address = addressOf(t);
  const chain = Boolean(t.brand || t['brand:wikidata']);

  let points = rule.base;
  const notes = [];
  if (km !== null) { points += km <= 8 ? 8 : km <= 15 ? 4 : km <= 25 ? 0 : -6; notes.push(`${km.toFixed(1)} km from the shop`); }
  if (phone) points += 5; else notes.push('no phone listed');
  if (website) points += 3;
  if (chain && rule.id !== 'dealer_luxury' && rule.id !== 'dealer') { points -= 10; notes.push('national brand: vendor may be chosen by corporate'); }
  if (rule.id === 'dealer' && TRUCK.test(`${name} ${t.brand || ''}`)) { points += 4; notes.push('truck brand: lift/wrap/PPF buyers'); }
  const score = points >= 80 ? 'A' : points >= 66 ? 'B' : 'C';

  const contact = [];
  if (phone) contact.push({ label: 'Phone', value: phone.slice(0, 40) });
  if (website) contact.push({ label: 'Website', value: website.slice(0, 200) });
  if (email) contact.push({ label: 'Email', value: email.slice(0, 160) });
  if (address) contact.push({ label: 'Address', value: address.slice(0, 200) });
  const source = `https://www.openstreetmap.org/${element.type}/${element.id}`;
  const who = rule.id.startsWith('dealer') ? 'the general manager or F&I/accessories manager'
    : ['insurance', 'repair_partner', 'towing'].includes(rule.id) ? 'the owner or manager' : 'the owner or fleet manager';

  return {
    name,
    score,
    points,
    segment: rule.id,
    need: rule.need,
    type: rule.type,
    service: rule.service,
    contact,
    why: [...rule.why, ...(notes.length ? [`Signals: ${notes.join('; ')}.`] : [])],
    pitch: rule.pitch,
    script: origin === DEFAULT_ORIGIN || origin.name === DEFAULT_ORIGIN.name
      ? `Hi, this is [your name] with V Performance on O'Connor Road. I'm calling for ${who}. We do PPF, wraps, vinyl graphics and collision repair here in San Antonio, and we set up simple local programs for businesses like ${name}. Who would be the right person to send a one-page price sheet to?`
      : `Hi, this is [your name] with ${origin.name}${origin.city ? ` here in ${origin.city}` : ''}. I'm calling for ${who}. We do ${origin.services || 'vehicle repair and upgrades'} close by, and we set up simple local programs for businesses like ${name}. Who would be the right person to send a one-page price sheet to?`,
    value: rule.value,
    source_note: `Found by the Vehicle Radar scanner in OpenStreetMap (${source}, ODbL). Business type only; current need, decision maker and contact details are not verified. Review before outreach and honor any do-not-contact request.`,
    source_url: source,
    km,
  };
}

// All elements -> ranked, de-duplicated prospects, best first.
export function rankProspects(elements, { origin = DEFAULT_ORIGIN, skipKeys = new Set(), limit = 50 } = {}) {
  const seen = new Set(skipKeys);
  const out = [];
  for (const el of elements || []) {
    const p = prospectFrom(el, origin);
    if (!p) continue;
    const key = nameKey(p.name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  out.sort((a, b) => b.points - a.points || (a.km ?? 99) - (b.km ?? 99));
  return out.slice(0, limit);
}

export async function fetchOverpass(query, { fetchImpl = fetch, timeoutMs = 25000 } = {}) {
  const failures = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const r = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': 'VehicleRadarScanner/1.0 (read-only business map search)', accept: 'application/json' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!r.ok) { failures.push(`${new URL(endpoint).hostname} ${r.status}`); continue; }
      const payload = await r.json();
      if (Array.isArray(payload.elements) && !payload.remark) return payload.elements;
      failures.push(`${new URL(endpoint).hostname} bad payload`);
    } catch (e) {
      failures.push(`${new URL(endpoint).hostname} ${e?.name || 'error'}`);
    }
  }
  const err = new Error('Map sources are busy. Try the scan again in a few minutes.');
  err.failures = failures;
  throw err;
}
