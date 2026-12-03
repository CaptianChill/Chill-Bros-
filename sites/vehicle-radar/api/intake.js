import { db, body, noStore, rateLimit, clientIp, setupPending } from './_util.js';
import { ownerAuthorized, validateSubmission } from './_intake.js';

// Deliberately separate from billing, notifications and account activation.
// Enable only in an isolated preview until the release acceptance checks pass.
export default async function handler(req, res) {
  noStore(res);
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!['GET','POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({error:'Method not allowed.'});
  }
  if (process.env.FLOWHQ_INTAKE_ENABLED !== 'true') return res.status(503).json({error:'Intake is awaiting release approval. No form was saved.'});
  if (!rateLimit(`intake:${clientIp(req)}`, 60, 60000)) return res.status(429).json({error:'Too many requests. Please try again shortly.'});
  const owner = ownerAuthorized(req);
  // A wrong owner PIN spends the shared owner budget (api/owner.js), not the 60/min intake budget.
  if (!owner && req.headers['x-admin-pin'] !== undefined && !rateLimit(`owner:${clientIp(req)}`, 10, 10 * 60 * 1000)) {
    return res.status(429).json({error:'Too many attempts. Please wait a few minutes and try again.'});
  }
  const token = req.headers['x-portal-token'];
  if (!owner && (typeof token !== 'string' || !/^[A-Za-z0-9_-]{20,80}$/.test(token))) return res.status(401).json({error:'Open your private account link.'});
  try {
    const sql = db();
    let buyer = null;
    if (!owner) {
      [buyer] = await sql`SELECT id FROM buyers WHERE token=${token} AND active=true`;
      if (!buyer) return res.status(401).json({error:'This account link is not active.'});
    }
    if (req.method === 'GET') {
      // Never return another tenant's records, even if a buyer_id is supplied.
      const records = owner
        ? await sql`SELECT id,buyer_id,form_id,form_version,answers,status,created_at FROM vr_intake_submissions ORDER BY created_at DESC LIMIT 100`
        : await sql`SELECT id,form_id,form_version,answers,status,created_at FROM vr_intake_submissions WHERE buyer_id=${buyer.id} ORDER BY created_at DESC LIMIT 100`;
      return res.status(200).json({records});
    }
    let input, parsed;
    try { input = body(req); parsed = validateSubmission(input, owner); }
    catch(e) { return res.status(400).json({error:e.message}); }
    // Internal company records are owner-only. Owners cannot forge a customer
    // submission by setting buyer_id in the body; customers use their account link.
    if (owner && parsed.form.group !== 'company') return res.status(400).json({error:'Use the customer account link for customer intake.'});
    const scope = buyer ? `buyer:${buyer.id}` : 'owner';
    const [saved] = await sql`INSERT INTO vr_intake_submissions (buyer_id,scope,submission_key,form_id,form_version,answers)
      VALUES (${buyer?.id || null},${scope},${input.submission_key}::uuid,${parsed.form.id},${parsed.form.version},${JSON.stringify(parsed.answers)}::jsonb)
      ON CONFLICT(scope,submission_key) DO UPDATE SET submission_key=EXCLUDED.submission_key
      WHERE vr_intake_submissions.form_id=EXCLUDED.form_id AND vr_intake_submissions.form_version=EXCLUDED.form_version AND vr_intake_submissions.answers=EXCLUDED.answers
      RETURNING id,status,created_at`;
    if (!saved) return res.status(409).json({error:'That submission reference was already used with different answers. Reload to submit a revision.'});
    return res.status(200).json({ok:true,record:saved});
  } catch(e) {
    if (setupPending(e)) return res.status(503).json({error:'Intake storage is awaiting setup. No form was saved.'});
    console.error('[intake]', e.code || e.name);
    return res.status(500).json({error:'Unable to save or retrieve intake. Keep this page open and retry.'});
  }
}
