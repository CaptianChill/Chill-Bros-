// The BookedUp watchdog ("the brain"). Runs a list of checks, fixes the small safe things itself,
// and tells the owner when a problem starts, while it lasts, and when it clears.
//
// Rule: automate everything except money. The watchdog never charges, refunds, voids or marks anything paid.
// Safe repairs it does by itself:
//   - creates missing database tables (idempotent migrations)
//   - re-sends messages that failed in the last day (provider hiccups), at most twice each
//   - clears old wrong-PIN records
// Everything else is an alert with a plain next step.
import { ensureSchema } from './_schema.js';
import { notify, retryFailed, siteUrl, channels, BOOKEDUP_BRAND } from './_notify.js';
import { adminPinStrong } from './_auth.js';
import { platformPaymentsReady } from './_square.js';
import { publicUrls } from './_shops.js';

const LEVELS = ['info', 'warn', 'critical'];
const REMIND_HOURS = { critical: 6, warn: 24, info: 24 * 7 };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const missing = (e) => e?.code === '42P01' || e?.code === '42703';
const rows = (p) => p.catch((e) => { if (missing(e)) return []; throw e; });

async function pageUp(url, fetchImpl) {
  const started = Date.now();
  try {
    const r = await fetchImpl(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'BookedUp-watchdog' } });
    return { ok: r.status < 500 && r.status !== 404, status: r.status, ms: Date.now() - started };
  } catch (e) { return { ok: false, status: 0, ms: Date.now() - started, error: e?.name || 'error' }; }
}

// Returns { findings: [{key, level, title, detail, repair}], repairs: [text], payments: {...} }.
export async function runChecks(sql, { fetchImpl = globalThis.fetch, checkPages = true } = {}) {
  const findings = [], repairs = [];
  const add = (key, level, title, detail = '', repair = '') => findings.push({ key, level, title, detail, repair });

  // 1. Database reachable.
  try { await sql`SELECT 1`; }
  catch (e) {
    add('db-down', 'critical', 'The database is not answering', `Leads cannot be saved right now (${e?.code || e?.name || 'error'}). Check Neon status and the DATABASE_URL setting in Vercel.`);
    return { findings, repairs, payments: null };
  }

  // 2. Missing tables: create them (safe, idempotent).
  try { if (await ensureSchema(sql)) repairs.push('Created missing database tables.'); }
  catch (e) { add('schema', 'critical', 'Database tables could not be set up', `Setup failed (${e?.code || e?.name}). Some pages will show "still being set up".`); }

  // 3. Messages that failed: retry them, then alert on what is still failing.
  try {
    const r = await retryFailed(sql);
    if (r.sent) repairs.push(`Re-sent ${plural(r.sent, 'message')} that had failed.`);
    const [f] = await rows(sql`SELECT count(*)::int AS n, max(error) AS error FROM vr_notifications WHERE status='failed' AND created_at > now() - interval '1 day'`);
    if (f?.n >= 3) add('messages-failing', 'warn', `${plural(f.n, 'message')} failed to send today`, `Last error: ${f.error || 'unknown'}. Check the email or text provider keys in Vercel.`, r.retried ? `Retried ${plural(r.retried, 'message')}.` : '');
  } catch (e) { console.error('[watch] message check', e?.code || e?.name); }

  // 4. Can alerts reach the owner at all?
  const ch = channels();
  if (ch.mode !== 'live' || !((ch.email_keys && ch.owner_email) || (ch.sms_keys && ch.owner_phone))) {
    add('alerts-unreachable', 'warn', 'Alerts cannot reach your phone or email yet', `Messages are in "${ch.mode}" mode and no owner email or text channel is connected, so alerts only show in the owner console. Connect Resend (email) or Twilio (text) and set OWNER_NOTIFY_EMAIL / OWNER_NOTIFY_PHONE.`);
  }

  // 5. Security: weak PIN, PIN guessing, form spam.
  if (!adminPinStrong()) add('weak-pin', 'warn', 'Owner PIN is too short', 'Change ADMIN_PIN in Vercel to 12 or more random characters.');
  try {
    const [g] = await rows(sql`SELECT count(*)::int AS n, count(DISTINCT ip)::int AS ips FROM vr_auth_failures WHERE created_at > now() - interval '1 hour'`);
    if (g?.n >= 20) add('pin-guessing', g.n >= 60 ? 'critical' : 'warn', 'Someone is guessing the owner PIN', `${plural(g.n, 'wrong PIN')} from ${g.ips} address${g.ips === 1 ? '' : 'es'} in the last hour. Sign-in locks automatically; change ADMIN_PIN if this keeps up.`, 'Lockout is on for those addresses.');
    await sql`DELETE FROM vr_auth_failures WHERE created_at < now() - interval '2 days'`.catch(() => {});
  } catch (e) { console.error('[watch] auth check', e?.code || e?.name); }
  try {
    const [s] = await sql`SELECT count(*)::int AS n FROM leads WHERE created_at > now() - interval '1 hour'`;
    const dupes = await sql`SELECT regexp_replace(phone, '[^0-9]', '', 'g') AS p, count(*)::int AS n FROM leads WHERE created_at > now() - interval '1 day' GROUP BY 1 HAVING count(*) >= 5 LIMIT 5`;
    if (s.n >= 30 || dupes.length) add('lead-spam', 'warn', 'Possible form spam', `${plural(s.n, 'quote request')} in the last hour${dupes.length ? `; ${plural(dupes.length, 'phone number')} sent 5+ requests today` : ''}. Review leads in the owner console and mark junk.`);
  } catch (e) { console.error('[watch] spam check', e?.code || e?.name); }

  // 6. Leads nobody is handling.
  try {
    const [u] = await sql`SELECT count(*)::int AS n FROM leads WHERE buyer_id IS NULL AND status = 'new' AND created_at < now() - interval '2 hours' AND created_at > now() - interval '14 days'`;
    if (u.n) add('leads-unrouted', 'warn', `${plural(u.n, 'lead')} waiting on you`, 'These came in over 2 hours ago and are not assigned to a business yet. Open Leads in the owner console. Demo requests from /shops land here too.');
  } catch (e) { console.error('[watch] lead check', e?.code || e?.name); }

  // 7. Money: report only. Never changes a bill or payment.
  let payments = null;
  try {
    const [b] = await rows(sql`SELECT
        count(*) FILTER (WHERE status='paid' AND paid_at > now() - interval '1 day')::int AS paid_n,
        coalesce(sum(amount_cents) FILTER (WHERE status='paid' AND paid_at > now() - interval '1 day'),0)::bigint AS paid_cents,
        count(*) FILTER (WHERE status='open' AND due_at < now() - interval '15 days')::int AS late_n,
        coalesce(sum(amount_cents) FILTER (WHERE status='open' AND due_at < now() - interval '15 days'),0)::bigint AS late_cents,
        count(*) FILTER (WHERE status='open')::int AS open_n
      FROM vr_shop_bills`);
    if (b) {
      payments = { paid_today: b.paid_n, paid_today_cents: Number(b.paid_cents), late: b.late_n, late_cents: Number(b.late_cents), open: b.open_n };
      if (b.late_n) add('bills-late', 'warn', `${plural(b.late_n, 'bill')} over 15 days late`, `$${(Number(b.late_cents) / 100).toFixed(2)} unpaid. Call those clients; the Terms let you pause their service.`);
      if (b.open_n && !platformPaymentsReady()) add('bill-pay-off', 'critical', 'Clients have bills but cannot pay by card', `${plural(b.open_n, 'open bill')}. BookedUp card payments are not switched on (Square relay or keys missing).`);
    }
    const [p] = await rows(sql`SELECT count(*)::int AS n FROM vr_payment_requests WHERE status='pending' AND checkout_url IS NOT NULL AND created_at < now() - interval '2 days' AND created_at > now() - interval '30 days'`);
    if (p?.n) add('customer-pay-stuck', 'info', `${plural(p.n, 'customer payment link')} opened but not finished`, 'Customers started paying a shop but have not completed it in 2+ days. The shop may want to follow up.');
  } catch (e) { console.error('[watch] payment check', e?.code || e?.name); }

  // 8. Uptime: the pages that make money must load.
  if (checkPages && fetchImpl) {
    const base = siteUrl();
    const pages = [['sales page', '/shops'], ['V Performance site', '/vperformance'], ['Terms', '/terms'], ['Privacy Policy', '/privacy']];
    try {
      const shops = await sql`SELECT b.id, b.business_name, coalesce(s.config,'{}'::jsonb) AS config FROM buyers b LEFT JOIN vr_business_settings s ON s.buyer_id=b.id WHERE b.active LIMIT 25`;
      for (const shop of shops) { const u = publicUrls(shop, shop.config); if (u.path && u.path !== '/vperformance') pages.push([`${shop.business_name} website`, u.path]); }
    } catch (e) { if (!missing(e)) console.error('[watch] shop list', e?.code || e?.name); }
    const results = await Promise.all(pages.map(async ([label, path]) => [label, path, await pageUp(base + path, fetchImpl)]));
    const down = results.filter(([, , r]) => !r.ok);
    if (down.length) add('pages-down', down.some(([, p]) => p === '/shops' || p.startsWith('/s/') || p === '/vperformance') ? 'critical' : 'warn',
      `${plural(down.length, 'page')} not loading`, down.map(([l, p, r]) => `${l} (${p}): ${r.status || r.error}`).join('; ') + '. If a deploy just went out, use Instant Rollback in Vercel to the last good version.');
    const slow = results.filter(([, , r]) => r.ok && r.ms > 5000);
    if (slow.length) add('pages-slow', 'info', `${plural(slow.length, 'page')} loading slowly`, slow.map(([l, , r]) => `${l}: ${(r.ms / 1000).toFixed(1)}s`).join('; '));
  }
  return { findings, repairs, payments };
}

// Saves findings, closes problems that went away, and alerts the owner on new, reminder-due and cleared problems.
export async function recordFindings(sql, { findings, repairs }) {
  const alerts = [];
  const seen = new Set(findings.map((f) => f.key));
  for (const f of findings) {
    const level = LEVELS.includes(f.level) ? f.level : 'warn';
    const [row] = await sql`INSERT INTO vr_watch_events (key, level, title, detail, repair) VALUES (${f.key}, ${level}, ${f.title}, ${f.detail}, ${f.repair || ''})
      ON CONFLICT (key) DO UPDATE SET level=EXCLUDED.level, title=EXCLUDED.title, detail=EXCLUDED.detail, repair=EXCLUDED.repair, last_seen=now(),
        first_seen=CASE WHEN vr_watch_events.resolved_at IS NOT NULL THEN now() ELSE vr_watch_events.first_seen END,
        notified_at=CASE WHEN vr_watch_events.resolved_at IS NOT NULL THEN NULL ELSE vr_watch_events.notified_at END, resolved_at=NULL
      RETURNING key, notified_at`;
    const due = !row.notified_at || (Date.now() - new Date(row.notified_at).getTime()) > REMIND_HOURS[level] * 3600000;
    if (due && level !== 'info') alerts.push({ ...f, level });
  }
  const cleared = await sql`UPDATE vr_watch_events SET resolved_at=now() WHERE resolved_at IS NULL AND NOT (key = ANY(${[...seen]}::text[])) RETURNING key, title, level, notified_at`;
  const stamp = new Date().toISOString().slice(0, 13);
  for (const a of alerts) {
    await notify(sql, 'watch_alert', { brand: BOOKEDUP_BRAND, shop: null, level: a.level, title: a.title, detail: a.detail, repair: a.repair }, `watch:${a.key}:${stamp}`);
    await sql`UPDATE vr_watch_events SET notified_at=now() WHERE key=${a.key}`;
  }
  for (const c of cleared) {
    if (c.notified_at && c.level !== 'info') await notify(sql, 'watch_alert', { brand: BOOKEDUP_BRAND, shop: null, resolved: true, level: c.level, title: c.title, detail: '' }, `watch-clear:${c.key}:${stamp}`);
  }
  return { alerted: alerts.length, cleared: cleared.length, repairs };
}

// One full pass: checks, repairs, alerts. Never throws.
export async function runWatch(sql, options = {}) {
  try {
    const result = await runChecks(sql, options);
    if (result.findings.some((f) => f.key === 'db-down')) { console.error('[watch] database down'); return { ok: false, ...result }; }
    const recorded = await recordFindings(sql, result);
    return { ok: !result.findings.some((f) => f.level === 'critical'), ...result, ...recorded };
  } catch (e) {
    console.error('[watch] run failed', e?.code || e?.name);
    return { ok: false, error: 'Watchdog run failed.' };
  }
}

export async function openEvents(sql) {
  return rows(sql`SELECT key, level, title, detail, repair, first_seen, last_seen, notified_at FROM vr_watch_events WHERE resolved_at IS NULL
    ORDER BY CASE level WHEN 'critical' THEN 0 WHEN 'warn' THEN 1 ELSE 2 END, last_seen DESC`);
}
