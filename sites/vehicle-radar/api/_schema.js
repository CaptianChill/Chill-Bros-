// Creates the business workspace tables (migrations/*.sql) the first time they are missing.
// Every migration is idempotent (IF NOT EXISTS / OR REPLACE), runs in order, and is serialized
// with an advisory lock, so a repeat or a parallel request is harmless.
import { MIGRATIONS } from './_schema-sql.js';

// The table each migration creates. Setup starts at the first migration whose table is missing,
// so a database that already has 001-005 only runs the newer ones.
export const MIGRATION_TABLES = {
  '008-flowhq-intake.sql': 'vr_intake_submissions',
  '009-flowbrain-policy.sql': 'vr_flowbrain_policy',
  '001-business.sql': 'vr_invoices', '002-square-sandbox.sql': 'vr_payment_requests', '003-admin-audit.sql': 'vr_admin_audit',
  '004-payment-ledger.sql': 'vr_manual_payments', '005-scheduling-notifications.sql': 'vr_notifications', '006-owner-lead-reviews.sql': 'vr_lead_reviews', '007-billing-followups.sql': 'vr_shop_bills',
};

// Split a SQL file into single statements, keeping $tag$ ... $tag$ bodies, quotes and comments intact.
export function splitSql(text) {
  const out = []; let cur = ''; let i = 0;
  while (i < text.length) {
    const c = text[i], rest = text.slice(i);
    if (rest.startsWith('--')) { const end = text.indexOf('\n', i); i = end < 0 ? text.length : end + 1; cur += '\n'; continue; }
    if (c === "'") { const end = text.indexOf("'", i + 1); const j = end < 0 ? text.length : end + 1; cur += text.slice(i, j); i = j; continue; }
    const tag = rest.match(/^\$[A-Za-z_]*\$/);
    if (tag) { const end = text.indexOf(tag[0], i + tag[0].length); const j = end < 0 ? text.length : end + tag[0].length; cur += text.slice(i, j); i = j; continue; }
    if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export const schemaStatements = (from = 0) => MIGRATIONS.slice(from).flatMap(([, text]) => splitSql(text));

// Returns true when it had to create the tables. `run(text)` executes one statement.
export async function ensureSchema(sql) {
  const tables = MIGRATIONS.map(([file]) => 'public.' + MIGRATION_TABLES[file]);
  const rows = await sql`SELECT t.name, to_regclass(t.name) IS NOT NULL AS ready FROM unnest(${tables}::text[]) AS t(name)`;
  const ready = new Map(rows.map(r => [r.name, r.ready]));
  const from = tables.findIndex(t => !ready.get(t));
  if (!rows.length || from < 0) return false;
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended('vehicle-radar:schema', 0))`,
    ...schemaStatements(from).map(s => sql(s, [])),
  ]);
  console.log('[schema] business workspace tables created');
  return true;
}
