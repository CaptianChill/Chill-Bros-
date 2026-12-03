// Advisory tax set-aside ("what to move to the TAXES account"). Never moves money; it only does the math.
// Not tax advice: the owner's CPA sets the real percentage (TAX_SET_ASIDE_PCT, default 30) and the sales tax rate.
// Texas taxes SaaS as a data processing service on 80% of the price; San Antonio combined rate 8.25% -> about 6.6%.
export const setAsidePct = () => { const n = Number(process.env.TAX_SET_ASIDE_PCT); return Number.isFinite(n) && n >= 0 && n <= 60 ? n : 30; };
export const RESERVE_PCT = 5;

// For one payment of `cents` (plan price, before any sales tax line). Commission is subtracted when known.
export function setAsideFor(cents, { commissionCents = 0 } = {}) {
  const base = Math.max(0, Number(cents) - Number(commissionCents || 0));
  return { income_tax_cents: Math.round(base * setAsidePct() / 100), reserve_cents: Math.round(base * RESERVE_PCT / 100), pct: setAsidePct() };
}

// Next federal estimated tax due date on or after `now` (Apr 15, Jun 15, Sep 15, Jan 15).
export function nextEstimateDue(now = new Date()) {
  const y = now.getUTCFullYear();
  const dates = [[y, 0, 15], [y, 3, 15], [y, 5, 15], [y, 8, 15], [y + 1, 0, 15]].map(([yy, m, d]) => new Date(Date.UTC(yy, m, d, 23, 59)));
  const due = dates.find((d) => d >= now);
  const label = { 0: 'Q4 (Sep to Dec income)', 3: 'Q1 (Jan to Mar income)', 5: 'Q2 (Apr to May income)', 8: 'Q3 (Jun to Aug income)' }[due.getUTCMonth()];
  return { date: due.toISOString().slice(0, 10), label };
}

// Money collected for BookedUp plans this month and this calendar quarter, and the suggested set-aside.
export async function taxSummary(sql) {
  const [r] = await sql`SELECT
      coalesce(sum(amount_cents) FILTER (WHERE paid_at >= date_trunc('month', now())), 0)::bigint AS month_cents,
      coalesce(sum(amount_cents) FILTER (WHERE paid_at >= date_trunc('quarter', now())), 0)::bigint AS quarter_cents,
      coalesce(sum(amount_cents) FILTER (WHERE paid_at >= date_trunc('year', now())), 0)::bigint AS year_cents
    FROM vr_shop_bills WHERE status = 'paid'`.catch((e) => { if (e?.code === '42P01') return [{}]; throw e; });
  const quarter = Number(r?.quarter_cents || 0), year = Number(r?.year_cents || 0);
  return {
    month_cents: Number(r?.month_cents || 0), quarter_cents: quarter, year_cents: year,
    set_aside_quarter_cents: setAsideFor(quarter).income_tax_cents, set_aside_year_cents: setAsideFor(year).income_tax_cents,
    pct: setAsidePct(), next_estimate: nextEstimateDue(),
    note: 'Advisory only, not tax advice. Rep commissions and business expenses lower what you owe; your CPA sets the real numbers.',
  };
}
