// BookedUp billing: what each shop owes BookedUp for its plan.
//
// The owner starts billing for a shop from the console (plan, monthly or yearly, start date, founding deal).
// That is saved on the shop as config.billing and creates the setup-fee bill and the first plan bill.
// Every day after that, the daily run (api/daily.js) creates the next bill on the shop's billing date.
// Bills are paid by card through BookedUp's own Square account (bill page /bill?b=<token>) or marked
// paid by the owner. Nothing here charges a card by itself: the shop taps Pay on its bill.
// Bills made by the daily run start as drafts and reach the shop only after the owner approves them.
import crypto from 'node:crypto';
import { planById } from './_plans.js';

// Founding shops: Growth at $349/month locked for 12 months, $499 setup. First 10 shops only.
export const FOUNDING = Object.freeze({ plan: 'pro', price_month: 349, setup_fee: 499, months: 12, limit: 10 });

const ymd = (d) => d.toISOString().slice(0, 10);
const nice = (s) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(s + 'T12:00:00Z'));
const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(new Date(s + 'T12:00:00Z').getTime());
// Same day-of-month n months later (the 31st becomes the last day of a short month).
export function addMonths(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, last))));
}

export function normalizeBilling(input, previous = {}) {
  const plan = planById(input?.plan) || planById(previous.plan);
  if (!plan) return { error: 'Pick a plan first.' };
  const cycle = input?.cycle === 'year' ? 'year' : 'month';
  const founding = input?.founding === true && plan.id === FOUNDING.plan && cycle === 'month';
  const start = validDate(input?.start) ? input.start : previous.start || ymd(new Date());
  const waiveSetup = input?.waive_setup === true;
  return { plan: plan.id, cycle, founding, start, waive_setup: waiveSetup, started_at: previous.started_at || new Date().toISOString() };
}

// Dollar amounts for a shop's billing settings.
export function amounts(billing) {
  const plan = planById(billing?.plan);
  if (!plan) return null;
  if (billing.cycle === 'year') return { plan, cycle: 'year', recurring: plan.price_year_month * 12, setup: billing.waive_setup ? 0 : plan.setup_fee_year ?? plan.setup_fee };
  if (billing.founding) return { plan, cycle: 'month', recurring: FOUNDING.price_month, setup: billing.waive_setup ? 0 : FOUNDING.setup_fee, founding: true };
  return { plan, cycle: 'month', recurring: plan.price_month, setup: billing.waive_setup ? 0 : plan.setup_fee };
}
// Founding price is locked for 12 months; after that the shop moves to the plan's normal monthly price.
function recurringFor(billing, periodIndex) {
  const a = amounts(billing);
  if (a.founding && periodIndex >= FOUNDING.months) return a.plan.price_month;
  return a.recurring;
}

// The bills a shop should have on `today` (YYYY-MM-DD): setup fee + one per period started so far.
export function billsDue(billing, today = ymd(new Date())) {
  const a = amounts(billing);
  if (!a || !validDate(billing.start) || billing.start > today) return [];
  const out = [];
  if (a.setup > 0) out.push({ kind: 'setup', period: billing.start.slice(0, 7), amount: a.setup, due: billing.start, description: `${a.plan.name} plan setup fee` });
  const step = a.cycle === 'year' ? 12 : 1;
  for (let i = 0; i < 600; i++) {
    const from = addMonths(billing.start, i * step);
    if (from > today) break;
    const to = addMonths(billing.start, (i + 1) * step);
    out.push({ kind: a.cycle, period: from, amount: a.cycle === 'year' ? a.recurring : recurringFor(billing, i), due: from,
      description: `${a.plan.name} plan${a.founding && i < FOUNDING.months ? ' (founding price)' : ''}, ${nice(from)} to ${nice(to)}${a.cycle === 'year' ? ' (yearly)' : ''}` });
  }
  // Only the latest couple of periods are created automatically, so a start date far in the past never floods a shop with bills.
  const recurring = out.filter((b) => b.kind !== 'setup');
  return [...out.filter((b) => b.kind === 'setup'), ...recurring.slice(-2)];
}

// Creates any missing bills for one shop. Returns the newly created rows.
// status 'open' = sent to the shop now (the owner clicked Start billing); 'draft' = waits for the owner's OK.
export async function ensureBills(sql, buyerId, billing, today, status = 'open') {
  const created = [];
  for (const bill of billsDue(billing, today)) {
    const [row] = await sql`INSERT INTO vr_shop_bills(buyer_id,kind,period,description,amount_cents,bill_token,request_key,due_at,status)
      VALUES(${buyerId},${bill.kind},${bill.period},${bill.description},${bill.amount * 100},${crypto.randomBytes(24).toString('base64url')},${crypto.randomUUID()},${bill.due + 'T15:00:00Z'}::timestamptz,${status === 'draft' ? 'draft' : 'open'})
      ON CONFLICT(buyer_id,kind,period) DO NOTHING RETURNING *`;
    if (row) created.push(row);
  }
  return created;
}

// Daily: new bills for every active shop with billing turned on. They are drafts: the owner approves each one before the shop gets it.
export async function runBilling(sql, today) {
  const shops = await sql`SELECT b.id,s.config->'billing' AS billing FROM buyers b JOIN vr_business_settings s ON s.buyer_id=b.id
    WHERE b.active AND s.config ? 'billing' AND coalesce((s.config->'billing'->>'paused')::boolean,false)=false`;
  const created = [];
  for (const shop of shops) {
    try { created.push(...await ensureBills(sql, shop.id, shop.billing, today, 'draft')); }
    catch (e) { console.error('[billing] shop skipped', shop.id, e?.code || e?.name); }
  }
  return created;
}
