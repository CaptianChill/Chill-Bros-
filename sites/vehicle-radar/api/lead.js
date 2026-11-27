import {
  body, clean, clientIp, configuredVPerformanceBuyerId, db, noStore, rateLimit,
  VPERFORMANCE_BUYER_NAMES,
} from './_util.js';

const VPERFORMANCE_SOURCE = 'V Performance page / ';

function attribution(value) {
  const source = clean(value, 120).replace(/[\x00-\x1F\x7F]+/g, ' ');
  if (!source) return 'direct';
  if (!/^https?:\/\//i.test(source)) return source;
  try {
    return new URL(source).hostname || 'direct';
  } catch {
    return 'direct';
  }
}

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let b;
  try {
    b = body(req);
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new TypeError();
  } catch {
    return res.status(400).json({ error: 'Invalid request. Please try again.' });
  }
  if (b.website) return res.status(200).json({ ok: true }); // honeypot

  const kind = b.kind === 'commercial' ? 'commercial' : 'local';
  const name = clean(b.name, 120);
  const phone = clean(b.phone, 40);
  const phoneDigits = phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  const email = clean(b.email, 160).toLowerCase();
  const company = clean(b.company, 160);
  const fleetSize = clean(b.fleet_size, 40);
  const vehicleTypes = clean(b.vehicle_types, 200);
  const vehicle = clean(b.vehicle, 160);
  const service = clean(b.service, 80);
  const coverage = clean(b.coverage, 80);
  const timeline = clean(b.timeline, 60);
  const zip = clean(b.zip, 10);
  const notes = clean(b.notes, 1000);
  if (!name || !/^\d{10,15}$/.test(phoneDigits)) {
    return res.status(400).json({ error: 'Please enter your name and a valid phone number.' });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
  }
  if (kind === 'commercial' && !company) return res.status(400).json({ error: 'Please enter your business name.' });
  if (b.consent !== true) return res.status(400).json({ error: 'Please check the box so we can contact you.' });
  if (!rateLimit(`lead:${clientIp(req)}`, 5, 60 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many requests. Please try again in a bit.' });
  }

  const rawSource = clean(b.source, 120);
  const legacySource = rawSource.startsWith(VPERFORMANCE_SOURCE);
  const branded = b.site === 'vperformance' || (!b.site && legacySource);
  const channel = attribution(legacySource ? rawSource.slice(VPERFORMANCE_SOURCE.length) : rawSource);
  const source = branded ? (VPERFORMANCE_SOURCE + channel).slice(0, 120) : channel;
  const buyerId = branded ? configuredVPerformanceBuyerId() : null;
  const dedupKey = `vehicle-radar:lead:${branded}:${kind}:${phoneDigits}`;

  try {
    const sql = db();
    await sql.transaction([
      // Serialize matching submissions before the INSERT takes its read-committed snapshot.
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${dedupKey}, 0))`,
      sql`
        WITH recipient AS (
          SELECT id FROM buyers
          WHERE id = ${buyerId}::integer AND active
            AND regexp_replace(lower(business_name), '[^a-z0-9]', '', 'g')
                = ANY(${VPERFORMANCE_BUYER_NAMES}::text[])
          FOR SHARE
        )
        INSERT INTO leads (
          kind, name, phone, email, company, fleet_size, vehicle_types, vehicle,
          service, coverage, timeline, zip, notes, source, consent, buyer_id, assigned_at, status
        )
        SELECT ${kind}, ${name}, ${phone}, ${email}, ${company}, ${fleetSize}, ${vehicleTypes},
               ${vehicle}, ${service}, ${coverage}, ${timeline}, ${zip}, ${notes}, ${source},
               true, recipient.id, CASE WHEN recipient.id IS NOT NULL THEN now() END,
               CASE WHEN recipient.id IS NULL THEN 'new' ELSE 'assigned' END
        FROM (VALUES (1)) AS intake(request)
        LEFT JOIN recipient ON true
        WHERE NOT EXISTS (
          SELECT 1 FROM leads
          WHERE created_at >= now() - interval '15 minutes'
            AND kind = ${kind} AND consent
            AND coalesce(left(source, length(${VPERFORMANCE_SOURCE}::text)) = ${VPERFORMANCE_SOURCE}, false) = ${branded}
            AND regexp_replace(regexp_replace(phone, '[^0-9]', '', 'g'), '^1([0-9]{10})$', '\\1') = ${phoneDigits}
            AND lower(name) = lower(${name})
            AND lower(coalesce(email, '')) = ${email}
            AND lower(coalesce(company, '')) = lower(${company})
            AND coalesce(fleet_size, '') = ${fleetSize}
            AND lower(coalesce(vehicle_types, '')) = lower(${vehicleTypes})
            AND lower(coalesce(vehicle, '')) = lower(${vehicle})
            AND coalesce(service, '') = ${service}
            AND coalesce(coverage, '') = ${coverage}
            AND coalesce(timeline, '') = ${timeline}
            AND coalesce(zip, '') = ${zip}
            AND coalesce(notes, '') = ${notes}
        )
      `,
    ], { isolationLevel: 'ReadCommitted' });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('[lead] Intake persistence failed', error?.code || error?.name || 'unknown');
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
