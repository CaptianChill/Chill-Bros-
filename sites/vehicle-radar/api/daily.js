// The daily run: new BookedUp bills on each shop's billing date, then due review requests and service reminders.
// GET  (Authorization: Bearer CRON_SECRET) is the Vercel cron.
// POST (x-admin-pin) runs it now from the owner console.
import crypto from 'node:crypto';
import { db, noStore, rateLimit, clientIp, setupPending } from './_util.js';
import { runBilling } from './_billing.js';
import { runFollowups } from './_followups.js';
import { notify, buyerRow, siteUrl, BOOKEDUP_BRAND } from './_notify.js';

const same = (a, b) => typeof a === 'string' && typeof b === 'string' && crypto.timingSafeEqual(
  crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

export async function runDaily(sql, today) {
  const bills = await runBilling(sql, today);
  for (const bill of bills) {
    const shop = await buyerRow(sql, bill.buyer_id).catch(() => null);
    if (shop) await notify(sql, 'bill_sent', { brand: BOOKEDUP_BRAND, shop, description: bill.description, amountCents: bill.amount_cents, link: `${siteUrl()}/bill?b=${encodeURIComponent(bill.bill_token)}` }, `bill:${bill.id}`);
  }
  const followups = await runFollowups(sql);
  return { bills_created: bills.length, followups_sent: followups.sent, followups_skipped: followups.skipped };
}

export default async function handler(req, res) {
  noStore(res);
  if (req.method === 'GET') {
    const secret = process.env.CRON_SECRET;
    if (!secret || !same(req.headers.authorization, `Bearer ${secret}`)) return res.status(401).json({ error: 'Unauthorized' });
  } else if (req.method === 'POST') {
    const pin = process.env.ADMIN_PIN;
    if (!pin || !same(req.headers['x-admin-pin'], pin)) {
      if (!rateLimit(`daily:${clientIp(req)}`, 10, 600000)) return res.status(429).json({ error: 'Too many attempts.' });
      return res.status(401).json({ error: 'Wrong PIN' });
    }
  } else return res.status(405).json({ error: 'Method not allowed' });
  try {
    return res.status(200).json({ ok: true, ...(await runDaily(db())) });
  } catch (e) {
    if (setupPending(e)) return res.status(503).json({ error: 'Open the owner console once to finish setup, then run again.' });
    console.error('[daily]', e?.code || e?.name);
    return res.status(500).json({ error: 'Daily run failed. It will try again tomorrow.' });
  }
}
