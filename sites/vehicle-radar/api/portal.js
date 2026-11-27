import { db, body, clean, BUYER_STATUSES, noStore } from './_util.js';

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
    const [buyer] = await sql`SELECT id, business_name, contact_name, services, active FROM buyers WHERE token = ${token}`;
    if (!buyer || !buyer.active) return res.status(401).json({ error: 'This link is not active. Contact your account manager.' });
    if (req.method === 'GET') {
      const [leads, cards] = await Promise.all([
        sql`SELECT id, created_at, assigned_at, kind, company, fleet_size, vehicle_types, name, phone, email, vehicle, service, coverage, timeline, zip, notes, source, buyer_status, buyer_notes
            FROM leads WHERE buyer_id = ${buyer.id} ORDER BY assigned_at DESC NULLS LAST`,
        sql`SELECT a.id AS assignment_id, a.assigned_at, a.buyer_status, a.buyer_notes, p.id, p.name, p.score, p.need, p.type, p.contact, p.why, p.pitch, p.script, p.value, p.source_note
            FROM assignments a JOIN prospects p ON p.id = a.prospect_id WHERE a.buyer_id = ${buyer.id} ORDER BY a.assigned_at DESC`,
      ]);
      return res.status(200).json({ buyer: { business_name: buyer.business_name, contact_name: buyer.contact_name, services: buyer.services }, leads, cards });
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
