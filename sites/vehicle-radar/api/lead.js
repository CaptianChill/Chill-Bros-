import { db, body, clean, rateLimit, clientIp, noStore, configuredVPerformanceBuyerId, VPERFORMANCE_BUYER_NAMES } from './_util.js';
import { notify, buyerRow, siteUrl } from './_notify.js';
import { shopBySlug, isVPerformance } from './_shops.js';
import { shopInfo } from './_shopinfo.js';

export default async function handler(req, res) {
  noStore(res);
  if (req.method === 'GET') return shopInfo(req, res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!rateLimit(`lead:${clientIp(req)}`, 5, 60 * 60 * 1000)) return res.status(429).json({ error: 'Too many requests. Please try again in a bit.' });
  let b;
  try { b = body(req); } catch { return res.status(400).json({ error: 'Invalid JSON body.' }); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'Invalid request body.' });
  if (b.website) return res.status(200).json({ ok: true }); // honeypot
  const kind = b.kind === 'commercial' ? 'commercial' : 'local';
  const name = clean(b.name, 120), phone = clean(b.phone, 40);
  if (!name || !/^\d{10,15}$/.test(phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''))) return res.status(400).json({ error: 'Please enter your name and a valid phone number.' });
  if (b.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(b.email, 160))) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (kind === 'commercial' && !clean(b.company, 160)) return res.status(400).json({ error: 'Please enter your business name.' });
  if (b.consent !== true) return res.status(400).json({ error: 'Please check the box so an installer can contact you.' });
  try {
    const sql = db();
    // Public callers choose a known business slug, never an arbitrary tenant id.
    const branded = b.business === 'vperformance' || b.site === 'vperformance' || clean(b.source, 120).startsWith('V Performance page / ');
    let buyerId = null, shopSource = '';
    if (b.business && b.business !== 'vperformance') {
      // Another shop's own website (/s/<slug>): the lead goes straight to that shop.
      const shop = await shopBySlug(sql, clean(b.business, 60)).catch((e) => { if (e?.code === '42P01') return null; throw e; });
      if (!shop) return res.status(400).json({ error: 'Unknown business.' });
      if (isVPerformance(shop)) return res.status(400).json({ error: 'Unknown business.' });
      buyerId = shop.id; shopSource = `${shop.business_name} website / `;
    }
    if (branded && !shopSource) {
      const configuredId = configuredVPerformanceBuyerId();
      const buyers = await sql`SELECT id FROM buyers WHERE regexp_replace(lower(business_name), '[^a-z0-9]', '', 'g') = ANY(${VPERFORMANCE_BUYER_NAMES}::text[]) AND active = true AND (${configuredId}::integer IS NULL OR id = ${configuredId})`;
      // Never lose a customer inquiry: if the shop can't be matched exactly, save it unassigned for the owner to route.
      if (buyers.length === 1) buyerId = buyers[0].id;
      else console.error('[lead] V Performance buyer not uniquely matched; saving unassigned', buyers.length);
    }
    const normalizedPhone = phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    const vehicle = clean(b.vehicle, 160), service = clean(b.service, 80);
    const source = branded && !shopSource ? 'V Performance page / ' + clean(clean(b.source, 120).replace(/^V Performance page \/ /, ''), 95) : shopSource ? clean(shopSource + clean(b.source, 80), 120) : clean(b.source, 120);
    // Serialize matching submissions across serverless instances; the second statement
    // takes a fresh READ COMMITTED snapshot after acquiring the transaction lock.
    const [, inserted] = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${buyerId || 0}:${normalizedPhone}:${vehicle.toLowerCase()}:${service.toLowerCase()}`}, 0))`,
      sql`INSERT INTO leads (kind, name, phone, email, company, fleet_size, vehicle_types, vehicle, service, coverage, timeline, zip, notes, source, consent, buyer_id, assigned_at, status)
      SELECT ${kind}, ${name}, ${phone}, ${clean(b.email, 160)}, ${clean(b.company, 160)}, ${clean(b.fleet_size, 40)}, ${clean(b.vehicle_types, 200)},
              ${vehicle}, ${service}, ${clean(b.coverage, 80)}, ${clean(b.timeline, 60)}, ${clean(b.zip, 10)},
              ${clean(b.notes, 1000)}, ${source}, true, ${buyerId}, ${buyerId ? new Date().toISOString() : null}, ${buyerId ? 'assigned' : 'new'}
      WHERE NOT EXISTS (
        SELECT 1 FROM leads WHERE buyer_id IS NOT DISTINCT FROM ${buyerId}::integer
          AND regexp_replace(regexp_replace(phone, '[^0-9]', '', 'g'), '^1([0-9]{10})$', '\\1') = ${normalizedPhone}
          AND lower(coalesce(vehicle, '')) = lower(${vehicle}) AND lower(coalesce(service, '')) = lower(${service})
          AND lower(name) = lower(${name}) AND lower(coalesce(email, '')) = lower(${clean(b.email, 160)})
          AND coalesce(notes, '') = ${clean(b.notes, 1000)} AND coalesce(coverage, '') = ${clean(b.coverage, 80)}
          AND coalesce(timeline, '') = ${clean(b.timeline, 60)} AND kind = ${kind}
          AND created_at > now() - interval '10 minutes'
      ) RETURNING id`
    ], { isolationLevel: 'ReadCommitted' });
    const leadId = inserted?.[0]?.id;
    if (leadId) {
      // Proof of consent (TCPA): the exact checkbox wording the person ticked, the page, IP and browser.
      await sql`UPDATE leads SET consent_text = ${clean(b.consent_text, 600) || null}, consent_page = ${clean(b.page, 200) || null},
        consent_ip = ${clientIp(req).slice(0, 64)}, consent_user_agent = ${clean(req.headers['user-agent'], 300) || null} WHERE id = ${leadId}`
        .catch((e) => console.error('[lead] consent record skipped', e?.code || e?.name));
      // Customer gets a receipt, the shop gets the lead, the owner gets a heads-up. Held in preview mode until switched on.
      const shop = await buyerRow(sql, buyerId).catch(() => null);
      await notify(sql, 'lead_received', {
        customer: { name, phone, email: clean(b.email, 160) }, shop, shopName: shop?.business_name || '',
        service, vehicle, notes: clean(b.notes, 300), portalUrl: shop?.token ? `${siteUrl()}/p/${shop.token}` : '',
      }, `lead:${leadId}`);
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[lead] persistence failed', e?.code || e?.name || 'unknown');
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
