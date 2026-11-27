// End-to-end check of estimate -> approval -> work order -> invoice -> payments -> receipts,
// against a throwaway local PostgreSQL. Run: TEST_PG_URL=postgres://... node --import ./register.mjs jobs.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import jobs from '../../sites/vehicle-radar/api/jobs.js';
import doc from '../../sites/vehicle-radar/api/doc.js';
import portal from '../../sites/vehicle-radar/api/portal.js';

process.env.DATABASE_URL = 'postgres://shim';
const psql = (s) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', process.env.TEST_PG_URL], { input: s });
psql(`DROP TABLE IF EXISTS job_payments, jobs, assignments, prospects, leads, buyers CASCADE;
CREATE TABLE buyers (id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz DEFAULT now(), active boolean DEFAULT true, business_name text NOT NULL, contact_name text, phone text, email text, services text[] DEFAULT ARRAY['PPF','Vinyl'], token text NOT NULL UNIQUE, notes text);
CREATE TABLE leads (id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), kind text DEFAULT 'local', name text NOT NULL, phone text NOT NULL, email text, company text, fleet_size text, vehicle_types text, vehicle text, service text, coverage text, timeline text, zip text, notes text, source text, consent boolean NOT NULL, buyer_id integer REFERENCES buyers(id), assigned_at timestamptz, status text DEFAULT 'new', buyer_status text DEFAULT 'new', buyer_notes text, owner_notes text);
CREATE TABLE prospects (id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text, score text, need text, type text, contact jsonb, why jsonb, pitch jsonb, script text, value text, source_note text);
CREATE TABLE assignments (id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, assigned_at timestamptz DEFAULT now(), prospect_id integer, buyer_id integer, buyer_status text DEFAULT 'new', buyer_notes text);
INSERT INTO buyers (business_name, contact_name, token) VALUES ('V Performance', 'Test Owner', 'synthetic-vp-owner-token-0001'), ('Sample Shop', 'Other', 'synthetic-other-owner-token-02');
INSERT INTO leads (name, phone, email, vehicle, service, coverage, consent, buyer_id, assigned_at, status) VALUES ('Test Customer', '2105550100', 'test@example.com', '2024 Test Coupe', 'PPF', 'Full front', true, 1, now(), 'assigned');`);

const VP = 'synthetic-vp-owner-token-0001', OTHER = 'synthetic-other-owner-token-02';
async function call(handler, headers, payload) {
  let status = 200, data;
  const req = { method: payload ? 'POST' : 'GET', headers, body: payload ? JSON.stringify(payload) : undefined, socket: { remoteAddress: '127.0.0.1' } };
  const res = { setHeader() {}, status(s) { status = s; return this; }, json(d) { data = d; return this; } };
  await handler(req, res);
  return { status, data };
}
const shop = (p, t = VP) => call(jobs, { 'x-portal-token': t }, p);
const cust = (token, p) => call(doc, { 'x-doc-token': token }, p);

// auth
assert.equal((await shop(undefined, 'nope')).status, 401);
assert.equal((await cust('short')).status, 404);

// settings validation and save
assert.equal((await shop({ action: 'settings', payment_link: 'javascript:alert(1)' })).status, 400);
assert.equal((await shop({ action: 'settings', payment_link: 'http://pay.example.com' })).status, 400);
let r = await shop({ action: 'settings', payment_link: 'https://checkout.example.com/vperformance', default_tax_bp: 825 });
assert.equal(r.status, 200, JSON.stringify(r.data));

// create from lead (prefill); other shop cannot use that lead
assert.equal((await shop({ action: 'create', lead_id: 1 }, OTHER)).status, 404);
r = await shop({ action: 'create', lead_id: 1 });
assert.equal(r.status, 200, JSON.stringify(r.data));
const job = r.data.job;
assert.equal(job.customer_name, 'Test Customer');
assert.equal(job.vehicle, '2024 Test Coupe');
assert.equal(job.number, 1001);
assert.equal(job.tax_bp, 825);
assert.equal(job.status, 'draft');

// customer cannot see a draft
assert.equal((await cust(job.token)).status, 404);
// cannot send an empty estimate
assert.equal((await shop({ action: 'send', id: job.id })).status, 409);

// item validation
const base = { action: 'update', id: job.id, customer_name: 'Test Customer', tax_bp: 825 };
assert.equal((await shop({ ...base, items: [] , deposit_cents: 0 })).status, 200); // empty allowed in draft
assert.equal((await shop({ ...base, items: [{ description: '', qty: 1, unit_cents: 100 }] })).status, 400);
assert.equal((await shop({ ...base, items: [{ description: 'x', qty: -1, unit_cents: 100 }] })).status, 400);
assert.equal((await shop({ ...base, items: [{ description: 'x', qty: 1, unit_cents: 1.5 }] })).status, 400);
assert.equal((await shop({ ...base, items: [{ description: 'x', qty: 1, unit_cents: 1000 }], deposit_cents: 5000 })).status, 400);

r = await shop({ ...base, items: [
  { description: 'Full front PPF (bumper, hood, fenders, mirrors)', qty: 1, unit_cents: 180000 },
  { description: 'Ceramic coating add-on', qty: 1, unit_cents: 45000 },
], deposit_cents: 50000, customer_notes: 'Allow 2 days.' });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.deepEqual(r.data.job.totals, { subtotal: 225000, tax: 18563, total: 243563, paid: 0, balance: 243563, deposit: 50000, deposit_due: 50000 });

// other shop cannot touch it
assert.equal((await shop({ ...base, items: [{ description: 'hijack', qty: 1, unit_cents: 1 }] }, OTHER)).status, 409);
assert.equal((await shop({ action: 'record_payment', id: job.id, kind: 'payment', method: 'cash', amount_cents: 100 }, OTHER)).status, 409);
assert.equal((await shop(undefined, OTHER)).data.jobs.length, 0);

// payments not allowed before approval
assert.equal((await shop({ action: 'record_payment', id: job.id, kind: 'deposit', method: 'cash', amount_cents: 100 })).status, 409);

// send -> lead becomes quoted; customer sees it, no pay button before approval
r = await shop({ action: 'send', id: job.id });
assert.equal(r.data.job.status, 'sent');
let lead = (await call(portal, { 'x-portal-token': VP })).data.leads[0];
assert.equal(lead.buyer_status, 'quoted');
r = await cust(job.token);
assert.equal(r.status, 200);
assert.equal(r.data.doc.status, 'sent');
assert.equal(r.data.pay_url, null);
assert.equal(r.data.totals.total, 243563);
assert.ok(!('token' in r.data.doc) && !('notes' in r.data.doc) && !('approved_ip' in r.data.doc));

// approval validation, then approve
assert.equal((await cust(job.token, { action: 'approve', name: 'T', agree: true })).status, 400);
assert.equal((await cust(job.token, { action: 'approve', name: 'Test Customer', agree: false })).status, 400);
r = await cust(job.token, { action: 'approve', name: 'Test Customer', agree: true });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.doc.status, 'approved');
assert.equal(r.data.pay_url, 'https://checkout.example.com/vperformance'); // deposit due
assert.equal((await cust(job.token, { action: 'approve', name: 'Again', agree: true })).status, 409);
assert.equal((await cust(job.token, { action: 'decline' })).status, 409);
lead = (await call(portal, { 'x-portal-token': VP })).data.leads[0];
assert.equal(lead.buyer_status, 'booked');

// items are locked after approval
assert.equal((await shop({ ...base, items: [{ description: 'x', qty: 1, unit_cents: 1 }] })).status, 409);

// schedule
assert.equal((await shop({ action: 'schedule', id: job.id, scheduled_at: 'nope' })).status, 400);
assert.equal((await shop({ action: 'schedule', id: job.id, scheduled_at: '2026-12-03T15:00:00Z', scheduled_end: '2026-12-02T15:00:00Z' })).status, 400);
r = await shop({ action: 'schedule', id: job.id, scheduled_at: '2026-12-03T15:00:00Z', scheduled_end: '2026-12-04T23:00:00Z' });
assert.equal(r.data.job.status, 'scheduled');

// deposit
assert.equal((await shop({ action: 'record_payment', id: job.id, kind: 'deposit', method: 'bitcoin', amount_cents: 50000 })).status, 400);
assert.equal((await shop({ action: 'record_payment', id: job.id, kind: 'deposit', method: 'card', amount_cents: 0 })).status, 400);
r = await shop({ action: 'record_payment', id: job.id, kind: 'deposit', method: 'card', amount_cents: 50000, reference: 'TEST-AUTH-1' });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.match(r.data.receipt_number, /^R-1001-/);
assert.equal(r.data.job.totals.deposit_due, 0);
assert.equal(r.data.job.totals.balance, 193563);
r = await cust(job.token);
assert.equal(r.data.pay_url, null, 'no pay button mid-job once deposit is in');
assert.equal(r.data.payments.length, 1);

// cancel blocked while money is recorded
assert.equal((await shop({ action: 'cancel', id: job.id })).status, 409);

// work order flow
assert.equal((await shop({ action: 'start', id: job.id })).data.job.status, 'in_progress');
assert.equal((await shop({ action: 'start', id: job.id })).status, 409);
assert.equal((await shop({ action: 'complete', id: job.id })).data.job.status, 'completed');
r = await cust(job.token);
assert.equal(r.data.pay_url, 'https://checkout.example.com/vperformance', 'balance payable once done');
assert.equal((await shop({ action: 'invoice', id: job.id })).data.job.status, 'invoiced');

// overpay rejected, then pay balance -> paid
assert.equal((await shop({ action: 'record_payment', id: job.id, kind: 'payment', method: 'cash', amount_cents: 193564 })).status, 400);
r = await shop({ action: 'record_payment', id: job.id, kind: 'payment', method: 'zelle', amount_cents: 193563 });
assert.equal(r.data.job.status, 'paid');
assert.equal(r.data.job.totals.balance, 0);
r = await cust(job.token);
assert.equal(r.data.doc.status, 'paid');
assert.equal(r.data.pay_url, null);
assert.equal(r.data.payments.length, 2);

// refund reopens to invoiced; refund can't exceed paid
assert.equal((await shop({ action: 'record_payment', id: job.id, kind: 'refund', method: 'card', amount_cents: 243564 })).status, 400);
r = await shop({ action: 'record_payment', id: job.id, kind: 'refund', method: 'card', amount_cents: 10000, note: 'Goodwill' });
assert.equal(r.data.job.status, 'invoiced');
assert.equal(r.data.job.totals.balance, 10000);

// decline path + edit after decline returns to draft
r = await shop({ action: 'create', customer_name: 'Walk-in Test' });
const j2 = r.data.job;
assert.equal(j2.number, 1002);
await shop({ action: 'update', id: j2.id, customer_name: 'Walk-in Test', tax_bp: 0, items: [{ description: 'Chrome delete', qty: 4, unit_cents: 12500 }], deposit_cents: 0 });
await shop({ action: 'send', id: j2.id });
r = await cust(j2.token, { action: 'decline', reason: 'Too pricey' });
assert.equal(r.data.doc.status, 'declined');
r = await shop({ action: 'update', id: j2.id, customer_name: 'Walk-in Test', tax_bp: 0, items: [{ description: 'Chrome delete', qty: 4, unit_cents: 10000 }], deposit_cents: 0 });
assert.equal(r.data.job.status, 'draft');
assert.equal(r.data.job.totals.total, 40000);
assert.equal((await shop({ action: 'cancel', id: j2.id })).data.job.status, 'canceled');

// canceled shop link hides everything; deactivated shop hides customer docs
psql(`UPDATE buyers SET active = false WHERE id = 1`);
assert.equal((await cust(job.token)).status, 404);
assert.equal((await shop(undefined)).status, 401);
console.log('PASS: jobs, approvals, scheduling, invoices, payments, refunds, receipts and tenant isolation');
