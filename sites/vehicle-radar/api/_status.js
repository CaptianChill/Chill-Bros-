// What is really switched on right now, for the owner console and the plan cards.
import { channels } from './_notify.js';
import { adminPinStrong } from './_auth.js';
import { isLive, squareEnv, merchants, platformConfigured, webhookConfig, webhookKeys } from './_square.js';

export function liveStatus() {
  const msg = channels();
  const hook = Boolean(webhookConfig().url && webhookKeys().length);
  return {
    messages: msg,
    payments: { env: squareEnv(), webhook: hook, shops: Object.keys(merchants()).map(Number), platform: platformConfigured() },
    cron: Boolean(process.env.CRON_SECRET),
    auto_billing: process.env.BOOKEDUP_AUTO_BILLING === 'on',
    admin_pin_strong: adminPinStrong(),
  };
}
// Plan-card features: live only when real customers would actually get them.
export function features() {
  const s = liveStatus();
  return { payments: isLive() && s.payments.webhook, email: s.messages.email, sms: s.messages.sms };
}
