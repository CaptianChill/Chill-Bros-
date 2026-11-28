import crypto from 'node:crypto';
import { db, noStore, rateLimit, clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';
export default async function handler(req, res) {
  noStore(res);
  const supplied = req.headers['x-admin-pin'];
  const correct = process.env.ADMIN_PIN && typeof supplied === 'string' && crypto.timingSafeEqual(crypto.createHash('sha256').update(supplied).digest(), crypto.createHash('sha256').update(process.env.ADMIN_PIN).digest());
  if (!correct) {
    if (!rateLimit(`audit:${clientIp(req)}`, 10, 600000)) return res.status(429).json({ error: 'Too many attempts.' });
    return res.status(401).json({ error: 'Administrator access required.' });
  }
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const events = await db()`SELECT id, occurred_at, entity, record_id, operation, changed_fields FROM vr_admin_audit ORDER BY id DESC LIMIT 200`;
    return res.status(200).json({ events });
  } catch (e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[audit]', e.code || e.name); return res.status(500).json({ error: 'Unable to load audit history.' }); }
}
