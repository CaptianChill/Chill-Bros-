import crypto from 'node:crypto';
import { db, body, noStore, rateLimit, clientIp, configuredVPerformanceBuyerId } from './_util.js';
import { SCANNER_NAME, overpassQuery, fetchOverpass, rankProspects, nameKey, geocode, DEFAULT_ORIGIN } from './_scanner.js';

// POST /api/scan (x-admin-pin) runs the lead scanner from the owner console.
// GET  /api/scan (Authorization: Bearer CRON_SECRET) is the daily Vercel cron.
// New cards land as owner_status 'new' for review. Nothing is sent to anyone.
// POST { buyer_id } searches around that shop (its saved map point, or its address looked up once) and,
// with assign: true, puts the cards on that shop's page. Without buyer_id it searches around V Performance.

const same = (a, b) => typeof a === 'string' && typeof b === 'string' && crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

export default async function handler(req, res) {
  noStore(res);
  const isCron = req.method === 'GET';
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  if (isCron) {
    const secret = process.env.CRON_SECRET;
    if (!secret || !same(req.headers.authorization, `Bearer ${secret}`)) return res.status(401).json({ error: 'Unauthorized' });
  } else {
    const pin = process.env.ADMIN_PIN;
    if (!pin) return res.status(503).json({ error: 'Administrator access is unavailable.' });
    if (!same(req.headers['x-admin-pin'], pin)) {
      if (!rateLimit(`scan:${clientIp(req)}`, 10, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return res.status(401).json({ error: 'Wrong PIN' });
    }
  }
  let b = {};
  if (!isCron) { try { b = body(req) || {}; } catch { return res.status(400).json({ error: 'Invalid JSON request.' }); } }
  const limit = Math.max(1, Math.min(40, Number.parseInt(b.limit, 10) || 15));
  const radiusKm = Math.max(3, Math.min(60, Number(b.radius_km) || 25));
  const assign = !isCron && b.assign === true;

  // Where to search: a chosen shop, or V Performance by default.
  let origin = DEFAULT_ORIGIN, shopId = null;
  const wanted = Number(b.buyer_id);
  if (!isCron && b.buyer_id != null) {
    if (!Number.isSafeInteger(wanted) || wanted < 1) return res.status(400).json({ error: 'Choose a shop.' });
    try {
      const sql = db();
      const [shop] = await sql`SELECT b.id, b.business_name, b.services, b.active, coalesce(s.config, '{}'::jsonb) AS config FROM buyers b LEFT JOIN vr_business_settings s ON s.buyer_id = b.id WHERE b.id = ${wanted}`;
      if (!shop || !shop.active) return res.status(404).json({ error: 'That shop was not found or is paused.' });
      let loc = shop.config.location;
      if (!loc && !shop.config.address && (Number(shop.id) === configuredVPerformanceBuyerId() || /^v\s*performance/i.test(shop.business_name))) loc = { ...DEFAULT_ORIGIN, city: 'San Antonio' };
      if (!(Number.isFinite(loc?.lat) && Number.isFinite(loc?.lon)) || (loc.from && loc.from !== shop.config.address)) {
        if (!shop.config.address) return res.status(409).json({ error: `Add ${shop.business_name}'s street address in its setup (Basics) first, so the finder knows where to search.` });
        loc = await geocode(shop.config.address).catch(() => null);
        if (!loc) return res.status(409).json({ error: `Couldn't find ${shop.business_name}'s address on the map. Check the address in its setup (Basics).` });
        loc = { ...loc, from: shop.config.address };
        await sql`UPDATE vr_business_settings SET config = jsonb_set(config, '{location}', ${JSON.stringify(loc)}::jsonb), updated_at = now() WHERE buyer_id = ${shop.id}`;
      }
      shopId = shop.id;
      origin = { name: shop.business_name, lat: loc.lat, lon: loc.lon, city: loc.city || '', services: (shop.services || []).slice(0, 4).join(', ').toLowerCase() };
    } catch (e) {
      if (e?.code === '42P01') return res.status(409).json({ error: 'Open the owner console once to finish setup, then try again.' });
      console.error('[scan] shop lookup failed', e?.code || e?.name);
      return res.status(500).json({ error: 'Server error' });
    }
  }

  let elements;
  try { elements = await fetchOverpass(overpassQuery(origin, radiusKm * 1000)); }
  catch (e) {
    console.error('[scan] map source failed', e.failures?.join('; ') || e.name);
    return res.status(503).json({ error: e.message });
  }

  try {
    const sql = db();
    // For a chosen shop, skip only what that shop already has, so two shops in one town can both get a nearby dealer.
    const existing = shopId ? await sql`SELECT p.name FROM prospects p JOIN assignments a ON a.prospect_id = p.id WHERE a.buyer_id = ${shopId}` : await sql`SELECT name FROM prospects`;
    const skipKeys = new Set(existing.map((r) => nameKey(r.name)));
    const ranked = rankProspects(elements, { origin, skipKeys, limit });
    const buyerId = assign ? (shopId || configuredVPerformanceBuyerId()) : null;
    if (assign && !buyerId) return res.status(409).json({ error: 'Choose a shop to send the cards to.' });
    const cards = [];
    for (const p of ranked) {
      const [row] = await sql`INSERT INTO prospects (name, score, need, type, service, contact, why, pitch, script, value, source_note, found_by)
        SELECT ${p.name}, ${p.score}, ${p.need}, ${p.type}, ${p.service}, ${JSON.stringify(p.contact)}::jsonb, ${JSON.stringify(p.why)}::jsonb,
               ${JSON.stringify(p.pitch)}::jsonb, ${p.script}, ${p.value}, ${p.source_note}, ${SCANNER_NAME}
        WHERE NOT EXISTS (SELECT 1 FROM prospects WHERE lower(trim(name)) = lower(${p.name}))
        RETURNING id, name, score, type`;
      // Already on file (found for another shop): reuse that card for this shop.
      if (!row && shopId) { const [prior] = await sql`SELECT id, name, score, type FROM prospects WHERE lower(trim(name)) = lower(${p.name}) LIMIT 1`; if (prior && buyerId) { await sql`INSERT INTO assignments (prospect_id, buyer_id) SELECT ${prior.id}, id FROM buyers WHERE id = ${buyerId} AND active ON CONFLICT DO NOTHING`; cards.push(prior); } continue; }
      if (!row) continue;
      if (buyerId) {
        await sql`WITH eligible AS (SELECT id FROM buyers WHERE id = ${buyerId} AND active)
          INSERT INTO assignments (prospect_id, buyer_id) SELECT ${row.id}, id FROM eligible ON CONFLICT DO NOTHING`;
        await sql`UPDATE prospects SET owner_status = 'sent', updated_at = now() WHERE id = ${row.id} AND owner_status = 'new'`;
      }
      cards.push(row);
    }
    return res.status(200).json({ ok: true, shop: origin.name, scanned: elements.length, matched: ranked.length, added: cards.length, assigned: Boolean(buyerId), cards });
  } catch (e) {
    console.error('[scan] save failed', { code: e.code || 'unknown' });
    return res.status(500).json({ error: 'Server error' });
  }
}
