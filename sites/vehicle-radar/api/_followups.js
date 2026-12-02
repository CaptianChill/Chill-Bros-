// Review requests and service reminders.
// When a job is paid in full, two follow-ups are scheduled for that customer:
//   review   - the next day (settings.followups.review_delay_days, default 1), only sent if the shop saved a review link
//   reminder - N months later (settings.followups.reminder_months, default 6; 0 turns reminders off)
// The daily run (api/daily.js) sends whatever is due through the normal message outbox (notify), so it
// follows NOTIFY_MODE, the customer's text opt-out, and is recorded on the shop's message log.
import { notify, buyerRow, siteUrl } from './_notify.js';
import { publicUrls } from './_shops.js';

export const followupSettings = (config) => {
  const f = config?.followups || {};
  const months = Number.isInteger(f.reminder_months) && f.reminder_months >= 0 && f.reminder_months <= 24 ? f.reminder_months : 6;
  const delay = Number.isInteger(f.review_delay_days) && f.review_delay_days >= 0 && f.review_delay_days <= 30 ? f.review_delay_days : 1;
  const reviewUrl = /^https:\/\/\S+$/i.test(f.review_url || '') ? String(f.review_url).slice(0, 500) : '';
  return { review_url: reviewUrl, review_delay_days: delay, reminder_months: months, reminder_note: String(f.reminder_note || '').slice(0, 300) };
};

// Called after an invoice is paid in full. Safe to call twice: one review and one reminder per estimate.
export async function scheduleFollowups(sql, buyerId, estimateId) {
  try {
    const [setting] = await sql`SELECT config FROM vr_business_settings WHERE buyer_id=${buyerId}`;
    const f = followupSettings(setting?.config);
    const review = new Date(Date.now() + f.review_delay_days * 86400000).toISOString();
    await sql`INSERT INTO vr_followups(buyer_id,kind,estimate_id,due_at) VALUES(${buyerId},'review',${estimateId},${review}::timestamptz) ON CONFLICT DO NOTHING`;
    if (f.reminder_months > 0) await sql`INSERT INTO vr_followups(buyer_id,kind,estimate_id,due_at) VALUES(${buyerId},'reminder',${estimateId},now() + make_interval(months => ${f.reminder_months})) ON CONFLICT DO NOTHING`;
  } catch (e) { console.error('[followups] schedule skipped', e?.code || e?.name); }
}

// Sends every follow-up that is due. Returns counts. Each row is claimed before sending, so two runs never double-send.
export async function runFollowups(sql, { limit = 200 } = {}) {
  const out = { sent: 0, skipped: 0 };
  const due = await sql`UPDATE vr_followups SET status='sent',done_at=now() WHERE id IN (
      SELECT id FROM vr_followups WHERE status='scheduled' AND due_at<=now() ORDER BY due_at LIMIT ${limit} FOR UPDATE SKIP LOCKED)
    RETURNING *`;
  for (const row of due) {
    let skip = '';
    try {
      const [[ctx], [setting], shop] = await Promise.all([
        sql`SELECT e.title,e.approval_token,c.name,c.phone,c.email,c.vehicle,c.marketing_opt_out_at,b.active FROM vr_estimates e JOIN vr_customers c ON c.id=e.customer_id AND c.buyer_id=e.buyer_id JOIN buyers b ON b.id=e.buyer_id WHERE e.id=${row.estimate_id} AND e.buyer_id=${row.buyer_id}`,
        sql`SELECT config FROM vr_business_settings WHERE buyer_id=${row.buyer_id}`,
        buyerRow(sql, row.buyer_id),
      ]);
      const f = followupSettings(setting?.config);
      if (!ctx || !ctx.active) skip = 'Shop paused or job removed.';
      else if (ctx.marketing_opt_out_at) skip = 'Customer unsubscribed.';
      else if (row.kind === 'review' && !f.review_url) skip = 'No review link saved for this shop.';
      if (!skip) {
        const customer = { name: ctx.name, phone: ctx.phone, email: ctx.email };
        const link = row.kind === 'review' ? f.review_url : publicUrls(shop, setting?.config).quote;
        const sent = await notify(sql, row.kind === 'review' ? 'review_request' : 'service_reminder',
          { customer, shop, skipShop: true, unsubscribe: `${siteUrl()}/unsubscribe?t=${encodeURIComponent(ctx.approval_token)}`, title: ctx.title, vehicle: ctx.vehicle, months: f.reminder_months, note: f.reminder_note, link }, `followup:${row.id}`);
        if (!sent.length) skip = 'No email or phone on file.';
      }
    } catch (e) { skip = 'Error: ' + (e?.code || e?.name || 'unknown'); }
    if (skip) { out.skipped++; await sql`UPDATE vr_followups SET status='skipped',note=${skip} WHERE id=${row.id}`.catch(() => {}); }
    else out.sent++;
  }
  return out;
}
