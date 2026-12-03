// The watchdog endpoint.
//   GET  (no auth)                           -> tiny health answer {ok, db} for uptime monitors. No details, no repairs.
//   GET  (Authorization: Bearer CRON_SECRET) -> full run: checks, safe repairs, owner alerts.
//   POST (x-admin-pin)                       -> full run from the owner console ("Check now"), with findings.
import crypto from 'node:crypto';
import { db, noStore, rateLimit, clientIp } from './_util.js';
import { adminGate } from './_auth.js';
import { runWatch, openEvents } from './_watch.js';

const same = (a, b) => typeof a === 'string' && typeof b === 'string' && crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

export default async function handler(req, res) {
  noStore(res);
  const sql = db();
  if (req.method === 'GET') {
    const secret = process.env.CRON_SECRET;
    if (secret && same(req.headers.authorization, `Bearer ${secret}`)) return res.status(200).json(await runWatch(sql));
    if (!rateLimit(`health:${clientIp(req)}`, 30, 60000)) return res.status(429).json({ ok: false });
    try { await sql`SELECT 1`; return res.status(200).json({ ok: true, db: true }); }
    catch { return res.status(503).json({ ok: false, db: false }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!(await adminGate(req, res, 'watch', sql))) return;
  const result = await runWatch(sql);
  return res.status(200).json({ ...result, open: await openEvents(sql).catch(() => []) });
}
