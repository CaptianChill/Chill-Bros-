// Pure helpers for the Square webhook (kept free of the database so tests run anywhere).
import { createHmac, timingSafeEqual } from 'node:crypto';
const PRODUCTS = [[/keep it fresh/i, 'Keep It Fresh'], [/site care/i, 'Site Care'], [/get found package/i, 'Get Found Package'], [/get found on google/i, 'Get Found on Google'], [/website refresh|rebrand/i, 'Website Refresh'], [/leads monthly/i, 'Leads Monthly'], [/starter pack/i, 'Growth Starter Pack'], [/google (business )?profile/i, 'Google profile tune-up'], [/competitor/i, 'Competitor report'], [/commercial (account )?prospects/i, '5 commercial prospects'], [/small fix/i, 'Website small fix'], [/landing page/i, 'Landing page'], [/business card/i, 'Digital business card'], [/branding/i, 'Branding starter kit'], [/essentials/i, 'Website Essentials setup'], [/business audit|website check/i, 'Business Audit'], [/launch/i, 'Launch setup'], [/growth/i, 'Growth setup'], [/dominate/i, 'Dominate setup'], [/site rescue/i, 'Site Rescue'], [/lead pack|10-lead/i, 'FlowFix lead pack'], [/fix ?list|flowfix/i, 'FlowFix List']];
export const productFor = note => /flowhq|flowbuilt|flowfix|fix list/i.test(note || '') ? (PRODUCTS.find(([r]) => r.test(note)) || [, 'FlowHQ'])[1] : null;
export function squareSigOk(key, notifyUrl, body, given) {
  if (!key || !given) return false;
  const want = createHmac('sha256', key).update(notifyUrl + body).digest('base64');
  return want.length === String(given).length && timingSafeEqual(Buffer.from(want), Buffer.from(String(given)));
}
