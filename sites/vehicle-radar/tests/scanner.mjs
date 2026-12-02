import assert from 'node:assert/strict';
import { classify, prospectFrom, rankProspects, overpassQuery, nameKey, DEFAULT_ORIGIN } from '../api/_scanner.js';

// Pure scanner checks. No network, no database.
let failures = 0;
const test = (name, fn) => { try { fn(); console.log(`PASS ${name}`); } catch (e) { failures++; console.log(`FAIL ${name}: ${e.message}`); } };
const el = (id, tags, lat = DEFAULT_ORIGIN.lat + 0.01, lon = DEFAULT_ORIGIN.lon) => ({ type: 'node', id, lat, lon, tags });

test('luxury dealer is an A-grade PPF prospect', () => {
  const p = prospectFrom(el(1, { name: 'Lexus of Somewhere', shop: 'car', phone: '+1-210-555-0100', website: 'https://example.test' }));
  assert.equal(p.segment, 'dealer_luxury'); assert.equal(p.score, 'A'); assert.equal(p.service, 'PPF');
  assert.match(p.source_note, /openstreetmap\.org\/node\/1/); assert.match(p.source_note, /not verified/);
});
test('competitors are never pitched', () => {
  for (const name of ['Alamo Wraps', 'SA Window Tint', 'Elite Detailing', 'Fast Signs', 'V Performance USA']) assert.equal(classify({ name, shop: 'car_repair' }), null, name);
});
test('towing beats generic repair, trades become fleet prospects', () => {
  assert.equal(classify({ name: 'Joe Towing', shop: 'car_repair' }).id, 'towing');
  assert.equal(classify({ name: 'Joe Plumbing', craft: 'plumber' }).id, 'fleet_trade');
  assert.equal(classify({ name: 'Ace Insurance', office: 'insurance' }).id, 'insurance');
});
test('apartment leasing offices and parts stores are skipped', () => {
  assert.equal(classify({ name: 'Elm Apartments leasing office', office: 'property_management' }), null);
  assert.equal(classify({ name: 'Bob Auto Electric', shop: 'car' }), null);
});
test('ranking dedupes by name and skips existing cards', () => {
  const r = rankProspects([el(1, { name: 'Porsche of Town', shop: 'car' }), el(2, { name: 'Porsche Town', shop: 'car' }), el(3, { name: 'Acme Roofing', craft: 'roofer' })], { skipKeys: new Set([nameKey('Acme Roofing')]) });
  assert.equal(r.length, 1); assert.equal(r[0].name, 'Porsche of Town');
});
test('query is bounded around the shop', () => {
  const q = overpassQuery(DEFAULT_ORIGIN, 10000); assert.match(q, /around:10000,29\.5678,-98\.3846/); assert.match(q, /out tags center/);
});
if (failures) { console.log(`${failures} scanner test(s) failed`); process.exit(1); }

// Handler auth contract: no map call or database touch without credentials.
{
  const fs = await import('node:fs/promises'); const path = await import('node:path'); const { fileURLToPath } = await import('node:url');
  const site = fileURLToPath(new URL('../', import.meta.url));
  const asModule = (t) => 'data:text/javascript;base64,' + Buffer.from(t).toString('base64');
  const util = (await fs.readFile(path.join(site, 'api/_util.js'), 'utf8')).replace(/import\s*\{\s*neon\s*\}\s*from\s*['"]@neondatabase\/serverless['"];?/, 'const neon = () => globalThis.__qaSql;');
  const scanner = asModule(await fs.readFile(path.join(site, 'api/_scanner.js'), 'utf8'));
  const auth = asModule((await fs.readFile(path.join(site, 'api/_auth.js'), 'utf8')).replace("'./_util.js'", JSON.stringify(asModule(util))));
  const src = (await fs.readFile(path.join(site, 'api/scan.js'), 'utf8')).replace("'./_util.js'", JSON.stringify(asModule(util))).replace("'./_auth.js'", JSON.stringify(auth)).replace("'./_scanner.js'", JSON.stringify(scanner));
  const handler = (await import(asModule(src))).default;
  let dbCalls = 0, netCalls = 0; globalThis.__qaSql = async (strings) => { if (!String(strings?.join?.('') || '').includes('vr_auth_failures')) dbCalls++; return []; };
  const realFetch = globalThis.fetch; globalThis.fetch = async () => { netCalls++; throw new Error('no network in tests'); };
  const run = async (req) => { const res = { statusCode: 200, setHeader() {}, status(n) { this.statusCode = n; return this; }, json(v) { this.value = v; return this; } }; await handler({ headers: {}, body: {}, ...req }, res); return res; };
  process.env.ADMIN_PIN = 'qa-only-pin'; process.env.CRON_SECRET = 'qa-cron-secret';
  const checks = [
    ['scan POST without PIN is rejected', { method: 'POST' }, 401],
    ['scan cron without secret is rejected', { method: 'GET' }, 401],
    ['scan cron with wrong secret is rejected', { method: 'GET', headers: { authorization: 'Bearer nope' } }, 401],
    ['scan rejects other methods', { method: 'DELETE' }, 405],
  ];
  for (const [name, req, code] of checks) {
    const r = await run(req);
    test(name, () => { assert.equal(r.statusCode, code); assert.equal(dbCalls, 0); assert.equal(netCalls, 0); });
  }
  const r = await run({ method: 'POST', headers: { 'x-admin-pin': 'qa-only-pin' } });
  test('scan with PIN reports a busy map source instead of crashing', () => { assert.equal(r.statusCode, 503); assert.equal(dbCalls, 0); });
  globalThis.fetch = realFetch;
  if (failures) { console.log(`${failures} scanner test(s) failed`); process.exit(1); }
}
