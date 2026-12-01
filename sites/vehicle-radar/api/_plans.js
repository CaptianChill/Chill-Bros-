// BookedUp (powered by Chill Pros) plans, priced as a complete package: the shop's website and quote page,
// lead alerts to the owner, and the shop software from quote to paid invoice. Set 2026-12-01 from the pricing audit.
// Plan ids stay stable (starter, pro, performance) so shops that already picked a plan keep it under its new name.
// price_year_month = monthly price when billed yearly (2 months free). setup_fee_year = setup fee on a yearly plan.
// Items marked "(coming soon)" are built but need the owner's accounts switched on. plansWithStatus() drops the tag
// by itself once that feature really works (see FEATURE_OF below), so the cards never promise something that is off.
// Billing: the owner starts billing a shop in the console (api/_billing.js); bills are paid through BookedUp's Square.
export const PLANS = Object.freeze([
  { id: 'software', name: 'Software only', price_month: 149, price_year_month: 124, setup_fee: 0, setup_fee_year: 0,
    blurb: 'For shops that keep their own website.',
    modules: ['customers', 'estimates', 'jobs', 'invoices'],
    includes: ['Private shop page for leads', 'Estimates with online customer approval', 'Calendar and customer self-booking', 'Jobs and invoices', 'Card payments online (coming soon)'] },
  { id: 'starter', name: 'Launch', price_month: 297, price_year_month: 247, setup_fee: 599, setup_fee_year: 299,
    blurb: 'Website, quote page and the full loop from lead to paid.',
    modules: ['customers', 'estimates', 'jobs', 'invoices'],
    includes: ['Branded website and online quote page, built for you', 'Instant new-lead alerts', 'Everything in Software only', 'Email updates to customers (coming soon)'] },
  { id: 'pro', name: 'Growth', price_month: 499, price_year_month: 416, setup_fee: 999, setup_fee_year: 499,
    blurb: 'More leads, more reviews, more repeat customers.',
    modules: ['customers', 'estimates', 'jobs', 'invoices', 'reports'],
    includes: ['Everything in Launch', 'Google Business Profile and local SEO upkeep every month', 'Local prospect list: dealers and fleets near you', 'Reports: quotes, jobs and money collected', 'Text updates to customers (coming soon)', 'Review requests and service reminders (coming soon)'] },
  { id: 'performance', name: 'Dominate', price_month: 997, price_year_month: 831, setup_fee: 1499, setup_fee_year: 749,
    blurb: 'Paid ads and outreach run for you. Plus 15% of ad spend.',
    modules: ['customers', 'estimates', 'jobs', 'invoices', 'reports'],
    includes: ['Everything in Growth', 'Google Ads and Local Services Ads managed (15% of ad spend)', 'Done-for-you outreach to dealers and fleets', 'Multi-bay scheduling', 'Priority phone support and a quarterly strategy call'] },
]);
export const planById = (id) => PLANS.find((p) => p.id === id) || null;

// Which live feature each "(coming soon)" item depends on.
export const FEATURE_OF = Object.freeze({
  'Card payments online (coming soon)': 'payments',
  'Email updates to customers (coming soon)': 'email',
  'Text updates to customers (coming soon)': 'sms',
  'Review requests and service reminders (coming soon)': 'messages',
});
// features = { payments, email, sms } booleans (live right now). "messages" = email or texts live.
export function plansWithStatus(features = {}) {
  const live = { ...features, messages: Boolean(features.email || features.sms) };
  return PLANS.map((p) => ({ ...p, includes: p.includes.map((item) => (FEATURE_OF[item] && live[FEATURE_OF[item]] ? item.replace(/ \(coming soon\)$/, '') : item)) }));
}
