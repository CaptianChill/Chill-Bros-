// Owner PIN check shared by every owner endpoint (console, onboarding, audit, daily run, scanner).
// Wrong PINs are counted in the database, so the lockout holds across every serverless instance
// (the in-memory limiter alone resets per instance, which leaves a short PIN open to guessing).
import crypto from 'node:crypto';
import { db, rateLimit, clientIp } from './_util.js';

export const PER_IP = 10, PER_IP_MINUTES = 15, GLOBAL = 100, GLOBAL_MINUTES = 60;
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

// A PIN shorter than 12 characters can be guessed; the owner console shows a warning until it is changed.
export const adminPinStrong = () => String(process.env.ADMIN_PIN || '').length >= 12;

// Returns true when the request carries the owner PIN. Otherwise it answers the request and returns false.
export async function adminGate(req, res, scope, sql = db()) {
  const expected = process.env.ADMIN_PIN;
  if (!expected) { res.status(503).json({ error: 'Administrator access is unavailable.' }); return false; }
  const supplied = req.headers['x-admin-pin'];
  // No PIN at all: nothing is being guessed, so answer without touching the database.
  if (typeof supplied !== 'string' || !supplied) { res.status(401).json({ error: 'Wrong PIN' }); return false; }
  const ip = clientIp(req);
  let locked = false;
  try {
    const [r] = await sql`SELECT count(*) FILTER (WHERE ip = ${ip} AND created_at > now() - make_interval(mins => ${PER_IP_MINUTES}))::int AS mine,
      count(*)::int AS everyone FROM vr_auth_failures WHERE created_at > now() - make_interval(mins => ${GLOBAL_MINUTES})`;
    locked = Number(r?.mine) >= PER_IP || Number(r?.everyone) >= GLOBAL;
  } catch (e) { if (e?.code !== '42P01') console.error('[auth] lockout check skipped', e?.code || e?.name); }
  if (locked) { res.status(429).json({ error: 'Too many wrong PINs. Owner sign-in is paused for a few minutes.' }); return false; }
  if (same(supplied, expected)) return true;
  if (!rateLimit(`${scope}:${ip}`, PER_IP, PER_IP_MINUTES * 60000)) { res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' }); return false; }
  try {
    await sql`INSERT INTO vr_auth_failures (scope, ip) VALUES (${scope}, ${ip.slice(0, 64)})`;
    await sql`DELETE FROM vr_auth_failures WHERE created_at < now() - interval '2 days'`;
  } catch (e) { if (e?.code !== '42P01') console.error('[auth] failure not recorded', e?.code || e?.name); }
  res.status(401).json({ error: 'Wrong PIN' });
  return false;
}
