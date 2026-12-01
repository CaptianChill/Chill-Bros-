import { db, body, clean, BUYER_STATUSES, noStore, setupPending } from './_util.js';
import { bookingConfig, openSlots, loadBusy } from './_slots.js';
import { notify, notifyMode } from './_notify.js';
import { publicUrls } from './_shops.js';

const toId = v => (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v);
const validId = v => Number.isSafeInteger(v) && v > 0;

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = clean(req.headers['x-portal-token'] || '', 80);
  if (token.length < 20) return res.status(401).json({ error: 'This link is not valid.' });
  try {
    const sql = db();
    const [buyer] = await sql`SELECT id, business_name, contact_name, phone, email, services, active FROM buyers WHERE token = ${token}`;
    if (!buyer || !buyer.active) return res.status(401).json({ error: 'This link is not active. Contact your account manager.' });
    if (req.method === 'GET') {
      const [leads, cards] = await Promise.all([
        sql`SELECT id, created_at, assigned_at, kind, company, fleet_size, vehicle_types, name, phone, email, vehicle, service, coverage, timeline, zip, notes, source, buyer_status, buyer_notes
            FROM leads WHERE buyer_id = ${buyer.id} ORDER BY assigned_at DESC NULLS LAST`,
        sql`SELECT a.id AS assignment_id, a.assigned_at, a.buyer_status, a.buyer_notes, p.id, p.name, p.score, p.need, p.type, p.contact, p.why, p.pitch, p.script, p.value, p.source_note
            FROM assignments a JOIN prospects p ON p.id = a.prospect_id WHERE a.buyer_id = ${buyer.id} ORDER BY a.assigned_at DESC`,
      ]);
      // Calendar: lead visits + booked jobs, open slots, and the message log. Missing tables = setup pending, leads still load.
      let brand = {};
      let schedule = { ready: false, visits: [], jobs: [], slots: [], messages: [], notify_mode: notifyMode() };
      try {
        const [setting] = await sql`SELECT config FROM vr_business_settings WHERE buyer_id = ${buyer.id}`;
        const config = bookingConfig(setting?.config?.booking);
        brand = { logo_url: setting?.config?.logo_url || '', brand_color: setting?.config?.brand_color || '', setup_done: Boolean(setting?.config?.setup?.done), site: publicUrls(buyer, setting?.config) };
        // Open BookedUp bills for this shop, shown as a pay banner on its page.
        brand.bills = await sql`SELECT description, amount_cents, due_at, bill_token FROM vr_shop_bills WHERE buyer_id = ${buyer.id} AND status = 'open' ORDER BY due_at`.catch((e) => { if (e?.code === '42P01') return []; throw e; });
        const [visits, jobs, messages, busy] = await Promise.all([
          sql`SELECT a.id, a.lead_id, a.customer_id, a.starts_at, a.duration_minutes, a.purpose, a.status, coalesce(l.name, c.name) AS name, coalesce(l.phone, c.phone) AS phone, coalesce(l.vehicle, c.vehicle) AS vehicle, l.service
              FROM vr_appointments a LEFT JOIN leads l ON l.id = a.lead_id AND l.buyer_id = a.buyer_id LEFT JOIN vr_customers c ON c.id = a.customer_id AND c.buyer_id = a.buyer_id
              WHERE a.buyer_id = ${buyer.id} AND a.status = 'confirmed' AND a.starts_at > now() - interval '1 day' ORDER BY a.starts_at`,
          sql`SELECT j.id, j.scheduled_at AS starts_at, j.status, j.booked_by, e.title, c.name, c.phone, c.vehicle
              FROM vr_jobs j JOIN vr_estimates e ON e.id = j.estimate_id AND e.buyer_id = j.buyer_id JOIN vr_customers c ON c.id = e.customer_id AND c.buyer_id = e.buyer_id
              WHERE j.buyer_id = ${buyer.id} AND j.status <> 'completed' ORDER BY j.scheduled_at`,
          sql`SELECT id, created_at, event, audience, channel, recipient, subject, body, status, error FROM vr_notifications WHERE buyer_id = ${buyer.id} ORDER BY created_at DESC LIMIT 40`,
          loadBusy(sql, buyer.id, config),
        ]);
        schedule = { ready: true, visits, jobs, messages, notify_mode: notifyMode(), tz: config.tz, slot_minutes: config.slot_minutes,
          slots: openSlots({ busy, config, notice: false }).slice(0, 200) };
      } catch (e) { if (!setupPending(e)) throw e; }
      return res.status(200).json({ buyer: { business_name: buyer.business_name, contact_name: buyer.contact_name, services: buyer.services, ...brand }, leads, cards, schedule });
    }
    let b;
    try {
      b = body(req);
    } catch {
      return res.status(400).json({ error: 'Invalid request body.' });
    }
    if (!b || typeof b !== 'object' || Array.isArray(b)) {
      return res.status(400).json({ error: 'Invalid request body.' });
    }
    if (b.action === 'book_visit' || b.action === 'cancel_visit') {
      try { return await visit(sql, buyer, b, res); }
      catch (e) { if (setupPending(e)) return res.status(503).json({ error: 'Scheduling is still being set up. Call the customer to book for now.' }); throw e; }
    }
    if (!BUYER_STATUSES.includes(b.status)) return res.status(400).json({ error: 'Bad status' });
    if (b.kind !== 'lead' && b.kind !== 'card') return res.status(400).json({ error: 'Bad request' });
    const id = typeof b.id === 'string' && /^\d+$/.test(b.id) ? Number(b.id) : b.id;
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid lead ID.' });
    const notes = clean(b.notes, 2000);
    const [saved] = b.kind === 'lead'
      ? await sql`UPDATE leads SET buyer_status = ${b.status}, buyer_notes = ${notes}
          WHERE id = ${id} AND buyer_id = ${buyer.id}
          RETURNING buyer_status, buyer_notes`
      : await sql`UPDATE assignments SET buyer_status = ${b.status}, buyer_notes = ${notes}
          WHERE id = ${id} AND buyer_id = ${buyer.id}
          RETURNING buyer_status, buyer_notes`;
    if (!saved) return res.status(404).json({ error: 'This lead is no longer available.' });
    return res.status(200).json({ ok: true, saved });
  } catch (e) {
    console.error('[portal] request failed', e.code || e.name);
    return res.status(500).json({ error: 'Server error' });
  }
}

// Book (or move) a lead's visit, or cancel it. The customer is told automatically.
async function visit(sql, buyer, b, res) {
  if (b.action === 'cancel_visit') {
    const id = toId(b.id); if (!validId(id)) return res.status(400).json({ error: 'Choose a visit.' });
    const [row] = await sql`UPDATE vr_appointments SET status = 'cancelled', updated_at = now() WHERE id = ${id} AND buyer_id = ${buyer.id} AND status = 'confirmed' RETURNING *`;
    if (!row) return res.status(404).json({ error: 'This visit was already cancelled or is not yours.' });
    const [lead] = await sql`SELECT name, phone, email FROM leads WHERE id = ${row.lead_id} AND buyer_id = ${buyer.id}`;
    if (b.notify !== false && lead) await notify(sql, 'visit_cancelled', { customer: lead, shop: buyer, skipShop: true, startsAt: row.starts_at }, `visit:${row.id}`);
    return res.status(200).json({ ok: true, visit: row });
  }
  const leadId = toId(b.lead_id), start = new Date(b.starts_at);
  if (!validId(leadId) || typeof b.starts_at !== 'string' || !Number.isFinite(start.getTime())) return res.status(400).json({ error: 'Pick a lead and a date and time.' });
  const now = Date.now();
  if (start.getTime() < now - 3600000 || start.getTime() > now + 180 * 86400000) return res.status(400).json({ error: 'Pick a time from now up to six months out.' });
  const minutes = [15, 30, 45, 60, 90, 120, 180, 240].includes(b.minutes) ? b.minutes : 60;
  const purpose = clean(b.purpose, 160);
  const [row] = await sql`INSERT INTO vr_appointments (buyer_id, lead_id, starts_at, duration_minutes, purpose)
      SELECT buyer_id, id, ${start.toISOString()}::timestamptz, ${minutes}, ${purpose} FROM leads WHERE id = ${leadId} AND buyer_id = ${buyer.id}
    ON CONFLICT (buyer_id, lead_id) WHERE status = 'confirmed' AND lead_id IS NOT NULL
    DO UPDATE SET starts_at = EXCLUDED.starts_at, duration_minutes = EXCLUDED.duration_minutes, purpose = EXCLUDED.purpose, updated_at = now()
    RETURNING *, (xmax <> 0) AS moved`;
  if (!row) return res.status(404).json({ error: 'This lead is no longer available.' });
  await sql`UPDATE leads SET buyer_status = 'contacted' WHERE id = ${leadId} AND buyer_id = ${buyer.id} AND buyer_status = 'new'`;
  const [lead] = await sql`SELECT name, phone, email, service FROM leads WHERE id = ${leadId} AND buyer_id = ${buyer.id}`;
  let notified = [];
  if (b.notify !== false) notified = await notify(sql, 'visit_booked', { customer: lead, shop: buyer, skipShop: true, startsAt: row.starts_at, purpose: purpose || lead?.service || '' }, `visit:${row.id}:${new Date(row.starts_at).toISOString()}`);
  return res.status(200).json({ ok: true, visit: row, notified: notified.length });
}
