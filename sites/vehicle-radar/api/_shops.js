// Each shop's public website and quote link: /s/<slug> (the quote form is on the same page at #quote).
// V Performance keeps its own hand-built site at /vperformance; its slug points there.
import { siteUrl } from './_notify.js';

export const slugify = (name) => String(name || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export const RESERVED = new Set(['owner', 'admin', 'api', 'p', 's', 'q', 'bill', 'quote', 'brand', 'img', 'customer', 'business', 'portal', 'onboarding', 'audit', 'bookedup', 'chill-pros']);
export const validSlug = (s) => typeof s === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(s) && !RESERVED.has(s);

export function isVPerformance(shop) {
  const id = process.env.VPERFORMANCE_BUYER_ID;
  if (id && shop?.id != null) return String(shop.id) === String(id);
  return ['vperformance', 'vperformanceautomotive'].includes(String(shop?.business_name || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
}
// Saved slug first, otherwise one made from the name.
export const slugFor = (shop, config) => (validSlug(config?.slug) ? config.slug : slugify(shop?.business_name));
export function publicUrls(shop, config) {
  if (isVPerformance(shop)) return { site: `${siteUrl()}/vperformance`, quote: `${siteUrl()}/vperformance/quote`, path: '/vperformance', quotePath: '/vperformance/quote' };
  const slug = slugFor(shop, config);
  return slug ? { site: `${siteUrl()}/s/${slug}`, quote: `${siteUrl()}/s/${slug}#quote`, path: `/s/${slug}`, quotePath: `/s/${slug}#quote` } : { site: '', quote: '', path: '', quotePath: '' };
}

// Active shop for a public slug, or null. Saved slugs win over names, so a rename never breaks a printed link.
export async function shopBySlug(sql, slug) {
  if (!validSlug(slug)) return null;
  const rows = await sql`SELECT b.id,b.business_name,b.phone,b.email,b.services,b.token,b.active,coalesce(s.config,'{}'::jsonb) AS config
    FROM buyers b LEFT JOIN vr_business_settings s ON s.buyer_id=b.id WHERE b.active=true`;
  const saved = rows.filter((r) => r.config?.slug === slug);
  if (saved.length === 1) return saved[0];
  const named = rows.filter((r) => !validSlug(r.config?.slug) && slugify(r.business_name) === slug);
  return named.length === 1 ? named[0] : null;
}
