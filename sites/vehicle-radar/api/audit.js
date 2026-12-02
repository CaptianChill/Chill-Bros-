import crypto from 'node:crypto';
import { adminGate } from './_auth.js';
import { db, noStore, rateLimit, clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';
export default async function handler(req, res) {
  noStore(res);
  if (!(await adminGate(req, res, 'audit'))) return;
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const events = await db()`SELECT id, occurred_at, entity, record_id, operation, changed_fields FROM vr_admin_audit ORDER BY id DESC LIMIT 200`;
    return res.status(200).json({ events });
  } catch (e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG }); console.error('[audit]', e.code || e.name); return res.status(500).json({ error: 'Unable to load audit history.' }); }
}
