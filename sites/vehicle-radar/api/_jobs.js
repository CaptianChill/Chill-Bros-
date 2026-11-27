// Shared job logic: estimates -> approval -> scheduled work order -> invoice -> payments/receipts.
// Money is always integer cents. No payment processor is called from here: the shop collects
// money through its own processor (payment link) or in person and records it, which issues a receipt.
import crypto from 'node:crypto';
import { clean } from './_util.js';

export const JOB_STATUSES = ['draft', 'sent', 'approved', 'declined', 'scheduled', 'in_progress', 'completed', 'invoiced', 'paid', 'canceled'];
export const PAYMENT_KINDS = ['deposit', 'payment', 'refund'];
export const PAYMENT_METHODS = ['card', 'cash', 'check', 'zelle', 'financing', 'other'];
export const EDITABLE = ['draft', 'sent', 'declined'];
export const PAYABLE = ['approved', 'scheduled', 'in_progress', 'completed', 'invoiced', 'paid'];
const MAX_CENTS = 100_000_000; // $1,000,000 ceiling per field

export const newToken = () => crypto.randomBytes(24).toString('base64url');

const int = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);

export function parseItems(raw) {
  if (!Array.isArray(raw)) throw new RangeError('Add at least one line item.');
  if (raw.length > 50) throw new RangeError('Up to 50 line items per estimate.');
  return raw.map((it, i) => {
    const description = clean(it?.description, 200);
    const qty = Math.round(int(it?.qty) * 100) / 100;
    const unit = int(it?.unit_cents);
    if (!description) throw new RangeError(`Line ${i + 1}: add a description.`);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 9999) throw new RangeError(`Line ${i + 1}: quantity must be between 0.01 and 9999.`);
    if (!Number.isSafeInteger(unit) || unit < 0 || unit > MAX_CENTS) throw new RangeError(`Line ${i + 1}: enter a valid price.`);
    return { description, qty, unit_cents: unit };
  });
}

export function totals(job, payments = []) {
  const items = Array.isArray(job.items) ? job.items : [];
  const subtotal = items.reduce((s, it) => s + Math.round(Number(it.qty) * Number(it.unit_cents)), 0);
  const tax = Math.round((subtotal * Number(job.tax_bp || 0)) / 10000);
  const total = subtotal + tax;
  let paid = 0;
  for (const p of payments) paid += p.kind === 'refund' ? -Number(p.amount_cents) : Number(p.amount_cents);
  const deposit = Math.min(Number(job.deposit_cents || 0), total);
  return { subtotal, tax, total, paid, balance: total - paid, deposit, deposit_due: Math.max(0, deposit - paid) };
}

export function parseCents(v, { min = 0, label = 'amount' } = {}) {
  const n = int(v);
  if (!Number.isSafeInteger(n) || n < min || n > MAX_CENTS) throw new RangeError(`Enter a valid ${label}.`);
  return n;
}

export function parseTaxBp(v) {
  const n = int(v);
  if (!Number.isSafeInteger(n) || n < 0 || n > 2000) throw new RangeError('Tax rate must be between 0% and 20%.');
  return n;
}

export function parsePaymentLink(v) {
  const s = clean(v, 500);
  if (!s) return '';
  let u;
  try { u = new URL(s); } catch { throw new RangeError('Payment link must be a full https:// address.'); }
  if (u.protocol !== 'https:' || !u.hostname.includes('.')) throw new RangeError('Payment link must be a full https:// address.');
  return u.toString();
}

export function parseWhen(v, label) {
  if (v === null || v === '' || v === undefined) return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new RangeError(`Enter a valid ${label}.`);
  const y = d.getUTCFullYear();
  if (y < 2020 || y > 2100) throw new RangeError(`Enter a valid ${label}.`);
  return d.toISOString();
}

// Allowed lifecycle moves the shop can make by hand.
export const TRANSITIONS = {
  start: { from: ['approved', 'scheduled'], to: 'in_progress' },
  complete: { from: ['approved', 'scheduled', 'in_progress'], to: 'completed' },
  invoice: { from: ['approved', 'scheduled', 'in_progress', 'completed'], to: 'invoiced' },
  // A job with money recorded against it cannot be canceled here; refund first.
  cancel: { from: ['draft', 'sent', 'approved', 'declined', 'scheduled', 'in_progress', 'completed', 'invoiced'], to: 'canceled' },
};

let ready = null;
export function ensureSchema(sql) {
  ready ||= sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended('vehicle-radar:jobs-schema', 0))`,
    sql`ALTER TABLE buyers ADD COLUMN IF NOT EXISTS payment_link text`,
    sql`ALTER TABLE buyers ADD COLUMN IF NOT EXISTS default_tax_bp integer NOT NULL DEFAULT 0`,
    sql`CREATE TABLE IF NOT EXISTS jobs (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      buyer_id integer NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
      lead_id integer REFERENCES leads(id) ON DELETE SET NULL,
      number integer NOT NULL,
      status text NOT NULL DEFAULT 'draft',
      customer_name text NOT NULL,
      customer_phone text, customer_email text, vehicle text, title text,
      items jsonb NOT NULL DEFAULT '[]'::jsonb,
      tax_bp integer NOT NULL DEFAULT 0,
      deposit_cents integer NOT NULL DEFAULT 0,
      notes text, customer_notes text,
      scheduled_at timestamptz, scheduled_end timestamptz,
      token text NOT NULL UNIQUE,
      sent_at timestamptz, approved_at timestamptz, approved_name text, approved_ip text,
      declined_at timestamptz, decline_reason text,
      started_at timestamptz, completed_at timestamptz, invoiced_at timestamptz,
      paid_at timestamptz, canceled_at timestamptz,
      UNIQUE (buyer_id, number)
    )`,
    sql`CREATE TABLE IF NOT EXISTS job_payments (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      created_at timestamptz NOT NULL DEFAULT now(),
      job_id integer NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      buyer_id integer NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('deposit', 'payment', 'refund')),
      amount_cents integer NOT NULL CHECK (amount_cents > 0),
      method text NOT NULL, reference text, note text,
      receipt_number text NOT NULL UNIQUE,
      received_at timestamptz NOT NULL DEFAULT now()
    )`,
    sql`CREATE INDEX IF NOT EXISTS jobs_buyer_idx ON jobs (buyer_id, created_at DESC)`,
    sql`CREATE INDEX IF NOT EXISTS job_payments_job_idx ON job_payments (job_id)`,
  ], { isolationLevel: 'ReadCommitted' }).catch((e) => { ready = null; throw e; });
  return ready;
}
