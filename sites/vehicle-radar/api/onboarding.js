import crypto from 'node:crypto';
import { db, body, clean, noStore, rateLimit, clientIp, setupPending, SETUP_PENDING_MSG } from './_util.js';
import { bookingConfig } from './_slots.js';
import { planById, plansWithStatus } from './_plans.js';
import { features } from './_status.js';
import { slugify, validSlug, isVPerformance } from './_shops.js';
import { followupSettings } from './_followups.js';

export const SETUP_STEPS = 6;

const modules = ['customers', 'estimates', 'jobs', 'invoices', 'reports'];
export default async function handler(req, res) {
  noStore(res);
  const pin = req.headers['x-admin-pin'];
  const correct = process.env.ADMIN_PIN && typeof pin === 'string' && crypto.timingSafeEqual(
    crypto.createHash('sha256').update(pin).digest(), crypto.createHash('sha256').update(process.env.ADMIN_PIN).digest());
  if (!correct) {
    if (!rateLimit(`onboarding:${clientIp(req)}`, 10, 600000)) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    return res.status(401).json({ error: 'Administrator access required.' });
  }
  try {
    const sql = db();
    if (req.method === 'GET') {
      const businesses = await sql`SELECT b.id, b.business_name, b.contact_name, b.phone, b.email, b.services, b.active, b.token, coalesce(s.config, '{}'::jsonb) AS config FROM buyers b LEFT JOIN vr_business_settings s ON s.buyer_id = b.id ORDER BY b.business_name`;
      return res.status(200).json({ businesses, available_modules: modules, plans: plansWithStatus(features()), setup_steps: SETUP_STEPS });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    let b;
    try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid JSON.' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'Invalid request.' });
    const id = Number(b.buyer_id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Choose a business.' });
    const name = clean(b.business_name, 160), email = clean(b.email, 160);
    if (!name || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ error: 'Enter a business name and valid email.' });
    const selected = Array.isArray(b.modules) ? [...new Set(b.modules.filter(m => modules.includes(m)))] : modules;
    if ((selected.includes('jobs') && !selected.includes('estimates')) || (selected.includes('invoices') && !selected.includes('jobs')) || (selected.includes('estimates') && !selected.includes('customers'))) return res.status(400).json({ error: 'Estimates require customers; jobs require estimates; invoices require jobs.' });
    const services = Array.isArray(b.services) ? b.services.map(s => clean(s, 60)).filter(Boolean).slice(0, 30) : [];
    if (!services.length) return res.status(400).json({ error: 'Select at least one specialty.' });
    const config = {
      modules: selected, address: clean(b.address, 500), service_areas: clean(b.service_areas, 1000),
      business_hours: clean(b.business_hours, 1000), lead_preferences: clean(b.lead_preferences, 1000),
      logo_url: clean(b.logo_url, 500), brand_color: /^#[0-9a-f]{6}$/i.test(b.brand_color || '') ? b.brand_color : '#d8b56b',
      subscription_plan: planById(b.plan)?.name || clean(b.subscription_plan, 80),
      plan: planById(b.plan)?.id || '',
      processor: ['none','square','stripe'].includes(b.processor) ? b.processor : 'none',
      processor_status: 'not_connected', owner_email: email,
    };
    // Public website + quote link: /s/<slug>. Unique; kept once saved so printed links never break on a rename.
    // V Performance keeps its own site at /vperformance.
    if (!isVPerformance({ id, business_name: name })) {
      const others = await sql`SELECT b.id, b.business_name, s.config->>'slug' AS slug FROM buyers b LEFT JOIN vr_business_settings s ON s.buyer_id = b.id`;
      const taken = new Set(others.filter((o) => Number(o.id) !== id).map((o) => (validSlug(o.slug) ? o.slug : slugify(o.business_name))));
      const saved = others.find((o) => Number(o.id) === id)?.slug;
      if (typeof b.slug === 'string' && b.slug.trim()) {
        const want = clean(b.slug, 60).toLowerCase();
        if (!validSlug(want)) return res.status(400).json({ error: 'Pick a web address with letters, numbers and dashes only (not a reserved word).' });
        if (taken.has(want)) return res.status(409).json({ error: `The web address /s/${want} is taken by another shop. Pick another one.` });
        config.slug = want;
      } else if (!validSlug(saved)) {
        const base = slugify(name) || 'shop';
        let want = validSlug(base) ? base : `${base}-shop`.replace(/^-+/, '');
        for (let n = 2; taken.has(want) && n < 100; n++) want = `${base}-${n}`;
        if (validSlug(want) && !taken.has(want)) config.slug = want;
      }
    }
    // Review link and service reminders (sent by the daily run after a job is paid).
    if (b.followups && typeof b.followups === 'object') {
      const url = clean(b.followups.review_url, 500);
      if (url && !/^https:\/\/\S+$/i.test(url)) return res.status(400).json({ error: 'The review link must start with https://' });
      config.followups = followupSettings({ followups: { review_url: url, reminder_months: Number(b.followups.reminder_months), review_delay_days: b.followups.review_delay_days === undefined ? 1 : Number(b.followups.review_delay_days), reminder_note: clean(b.followups.reminder_note, 300) } });
    }
    // Short public blurb for the shop's website.
    if (typeof b.tagline === 'string') config.tagline = clean(b.tagline, 160);
    // Real calendar settings: these drive the times customers can book.
    if (b.booking && typeof b.booking === 'object') config.booking = bookingConfig(b.booking);
    // Guided setup progress: furthest step reached, and when the shop went live.
    const step = Number(b.setup_step);
    if (Number.isInteger(step) && step >= 1 && step <= SETUP_STEPS) {
      config.setup = { step, done: b.setup_done === true };
      if (config.setup.done) config.setup.launched_at = clean(b.launched_at, 40) || new Date().toISOString();
    }
    if (config.logo_url && !/^https:\/\//i.test(config.logo_url) && !/^\/(?:img|brand)\/[\w.-]+(?:\?v=\d+)?$/.test(config.logo_url)) return res.status(400).json({ error: 'Use an HTTPS logo URL or an existing /img/ or /brand/ image.' });
    const [, [saved]] = await sql.transaction([
      sql`UPDATE buyers SET business_name = ${name}, contact_name = ${clean(b.contact_name, 120)}, phone = ${clean(b.phone, 40)}, email = ${email}, services = ${services} WHERE id = ${id} RETURNING id`,
      sql`INSERT INTO vr_business_settings (buyer_id, config) SELECT id, ${JSON.stringify(config)}::jsonb FROM buyers WHERE id = ${id} ON CONFLICT (buyer_id) DO UPDATE SET config = vr_business_settings.config || EXCLUDED.config, updated_at = now() RETURNING buyer_id`,
    ]);
    if (!saved) return res.status(404).json({ error: 'Business not found.' });
    return res.status(200).json({ ok: true });
  } catch (e) { if (setupPending(e)) return res.status(503).json({ error: SETUP_PENDING_MSG });
    console.error('[onboarding]', e.code || e.name);
    return res.status(500).json({ error: 'Unable to save business settings.' });
  }
}
