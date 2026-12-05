// Pure helpers for the Square webhook (kept free of the database so tests run anywhere).
import { createHmac, timingSafeEqual } from 'node:crypto';
const PRODUCTS = [[/business audit|website check/i, 'Business Audit'], [/launch/i, 'Launch setup'], [/growth/i, 'Growth setup'], [/dominate/i, 'Dominate setup'], [/site rescue/i, 'Site Rescue'], [/lead pack|10-lead/i, 'FlowFix lead pack'], [/fix ?list|flowfix/i, 'FlowFix List']];
export const productFor = note => /flowhq|flowfix|fix list/i.test(note || '') ? (PRODUCTS.find(([r]) => r.test(note)) || [, 'FlowHQ'])[1] : null;
export function squareSigOk(key, notifyUrl, body, given) {
  if (!key || !given) return false;
  const want = createHmac('sha256', key).update(notifyUrl + body).digest('base64');
  return want.length === String(given).length && timingSafeEqual(Buffer.from(want), Buffer.from(String(given)));
}
