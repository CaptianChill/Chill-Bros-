import crypto from 'node:crypto';
import { db, body, noStore, rateLimit, clientIp, configuredVPerformanceBuyerId } from './_util.js';
import { SCANNER_NAME, overpassQuery, fetchOverpass, rankProspects, nameKey } from './_scanner.js';

// POST /api/scan (x-admin-pin) runs the lead scanner from the owner console.
// GET  /api/scan (Authorization: Bearer CRON_SECRET) is the daily Vercel cron.
// New cards land as owner_status 'new' for review. Nothing is sent to anyone.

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

  let elements;
  try { elements = await fetchOverpass(overpassQuery(undefined, radiusKm * 1000)); }
  catch (e) {
    console.error('[scan] map source failed', e.failures?.join('; ') || e.name);
    return res.status(503).json({ error: e.message });
  }

  try {
    const sql = db();
    const existing = await sql`SELECT name FROM prospects`;
    const skipKeys = new Set(existing.map((r) => nameKey(r.name)));
    const ranked = rankProspects(elements, { skipKeys, limit });
    const buyerId = assign ? configuredVPerformanceBuyerId() : null;
    if (assign && !buyerId) return res.status(409).json({ error: 'Set VPERFORMANCE_BUYER_ID before sending scanner cards to the shop.' });
    const cards = [];
    for (const p of ranked) {
      const [row] = await sql`INSERT INTO prospects (name, score, need, type, service, contact, why, pitch, script, value, source_note, found_by)
        SELECT ${p.name}, ${p.score}, ${p.need}, ${p.type}, ${p.service}, ${JSON.stringify(p.contact)}::jsonb, ${JSON.stringify(p.why)}::jsonb,
               ${JSON.stringify(p.pitch)}::jsonb, ${p.script}, ${p.value}, ${p.source_note}, ${SCANNER_NAME}
        WHERE NOT EXISTS (SELECT 1 FROM prospects WHERE lower(trim(name)) = lower(${p.name}))
        RETURNING id, name, score, type`;
      if (!row) continue;
      if (buyerId) {
        await sql`WITH eligible AS (SELECT id FROM buyers WHERE id = ${buyerId} AND active)
          INSERT INTO assignments (prospect_id, buyer_id) SELECT ${row.id}, id FROM eligible ON CONFLICT DO NOTHING`;
        await sql`UPDATE prospects SET owner_status = 'sent', updated_at = now() WHERE id = ${row.id} AND owner_status = 'new'`;
      }
      cards.push(row);
    }
    return res.status(200).json({ ok: true, scanned: elements.length, matched: ranked.length, added: cards.length, assigned: Boolean(buyerId), cards });
  } catch (e) {
    console.error('[scan] save failed', { code: e.code || 'unknown' });
    return res.status(500).json({ error: 'Server error' });
  }
}
