// Rep commission on collected money (plan agreed 2026-12-02). No imports: unit tests load this without the database driver.
//   20% of a setup fee; a flat $50 on the first payment of a Software-only client (that plan has no setup fee);
//   12% of every monthly or yearly payment, or 15% once the rep has 5+ paying clients.
// Lines are only created for bills that are actually paid, so reps are paid on collected money only.
// Nothing here pays anyone: the owner writes the check and marks the line paid on the console.
// Upsell bonuses and the 60-day clawback stay manual (add or void a line), so the owner decides.
export const RATES = Object.freeze({ setup_bp: 2000, recurring_bp: 1200, boosted_bp: 1500, boost_at: 5, software_first_cents: 5000 });

export function commissionFor({ kind, amount_cents, plan, firstPaid, payingClients }) {
  const amount = Number(amount_cents) || 0;
  if (kind === 'setup') return { rate_bp: RATES.setup_bp, amount_cents: Math.round(amount * RATES.setup_bp / 10000) };
  const rate = payingClients >= RATES.boost_at ? RATES.boosted_bp : RATES.recurring_bp;
  const bonus = plan === 'software' && firstPaid ? RATES.software_first_cents : 0;
  return { rate_bp: rate, amount_cents: Math.round(amount * rate / 10000) + bonus };
}

// Creates the missing payout lines for paid bills of clients that have a rep. Safe to run any number of times.
export async function syncPayouts(sql) {
  const bills = await sql`SELECT sb.id, sb.buyer_id, sb.kind, sb.amount_cents, sb.paid_at, rc.rep_id,
      s.config->'billing'->>'plan' AS plan,
      NOT EXISTS (SELECT 1 FROM vr_shop_bills p WHERE p.buyer_id = sb.buyer_id AND p.status = 'paid' AND p.paid_at < sb.paid_at) AS first_paid
    FROM vr_shop_bills sb
    JOIN vr_rep_clients rc ON rc.buyer_id = sb.buyer_id AND sb.paid_at >= rc.since
    LEFT JOIN vr_business_settings s ON s.buyer_id = sb.buyer_id
    WHERE sb.status = 'paid' AND NOT EXISTS (SELECT 1 FROM vr_rep_payouts po WHERE po.bill_id = sb.id)
    ORDER BY sb.paid_at LIMIT 500`;
  let created = 0;
  for (const bill of bills) {
    // Paying clients: this rep's clients with a paid bill in the 45 days before this payment (the monthly tier check).
    const [{ n }] = await sql`SELECT count(DISTINCT p.buyer_id)::int AS n FROM vr_shop_bills p JOIN vr_rep_clients rc ON rc.buyer_id = p.buyer_id
      WHERE rc.rep_id = ${bill.rep_id} AND p.status = 'paid' AND p.paid_at > ${bill.paid_at}::timestamptz - interval '45 days' AND p.paid_at <= ${bill.paid_at}`;
    const line = commissionFor({ kind: bill.kind, amount_cents: bill.amount_cents, plan: bill.plan, firstPaid: bill.first_paid, payingClients: n });
    const rows = await sql`INSERT INTO vr_rep_payouts (rep_id, bill_id, buyer_id, rate_bp, amount_cents)
      VALUES (${bill.rep_id}, ${bill.id}, ${bill.buyer_id}, ${line.rate_bp}, ${line.amount_cents}) ON CONFLICT (bill_id) DO NOTHING RETURNING id`;
    created += rows.length;
  }
  return created;
}
