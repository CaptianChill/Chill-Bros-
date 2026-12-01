// Public info for a shop's own website (/s/<slug>), served as GET /api/lead?shop=<slug> (keeps the function count under Vercel's limit). Only what a customer should see: no tokens, no owner email.
import { db, clean, noStore, rateLimit, clientIp } from './_util.js';
import { shopBySlug, isVPerformance, publicUrls } from './_shops.js';
import { bookingConfig } from './_slots.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const hourLabel = (h) => (h === 0 || h === 24 ? '12am' : h === 12 ? '12pm' : h > 12 ? `${h - 12}pm` : `${h}am`);
// "Mon–Fri 9am–6pm · Sat 10am–2pm" from the calendar the shop set up.
export function hoursText(booking) {
  const groups = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const h = booking.hours?.[d], key = h ? `${h[0]}-${h[1]}` : '';
    const last = groups[groups.length - 1];
    if (key && last && last.key === key && (last.end + 1) % 7 === d) { last.end = d; continue; }
    if (key) groups.push({ key, start: d, end: d, h });
  }
  return groups.map((g) => `${DAYS[g.start]}${g.end !== g.start ? '–' + DAYS[g.end] : ''} ${hourLabel(g.h[0])}–${hourLabel(g.h[1])}`).join(' · ');
}

export async function shopInfo(req, res) {
  noStore(res);
  if (!rateLimit(`shop:${clientIp(req)}`, 120, 60000)) return res.status(429).json({ error: 'Too many requests.' });
  const slug = clean(req.query?.shop ?? new URL(req.url || '/', 'http://x').searchParams.get('shop'), 60).toLowerCase();
  try {
    const shop = await shopBySlug(db(), slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    if (isVPerformance(shop)) return res.status(200).json({ redirect: '/vperformance' });
    const c = shop.config || {};
    const booking = bookingConfig(c.booking);
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    return res.status(200).json({ shop: {
      name: shop.business_name, phone: shop.phone || '', services: shop.services || [], address: c.address || '', areas: c.service_areas || '',
      hours: c.business_hours || (c.booking ? hoursText(booking) : ''), tagline: c.tagline || '', logo_url: /^https:\/\/|^\/(img|brand)\//.test(c.logo_url || '') ? c.logo_url : '',
      brand_color: /^#[0-9a-f]{6}$/i.test(c.brand_color || '') ? c.brand_color : '#f5c518', review_url: c.followups?.review_url || '', slug, url: publicUrls(shop, c).site,
    } });
  } catch (e) {
    if (e?.code === '42P01') return res.status(404).json({ error: 'Shop not found.' });
    console.error('[shop]', e?.code || e?.name);
    return res.status(500).json({ error: 'Unable to load this shop.' });
  }
}
