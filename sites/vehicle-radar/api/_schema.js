// Creates the business workspace tables (migrations/*.sql) the first time they are missing.
// Every migration is idempotent (IF NOT EXISTS / OR REPLACE), runs in order, and is serialized
// with an advisory lock, so a repeat or a parallel request is harmless.
import { MIGRATIONS } from './_schema-sql.js';

// The newest table any migration creates; if it exists, the schema is current.
const NEWEST_TABLE = 'vr_notifications';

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

export const schemaStatements = () => MIGRATIONS.flatMap(([, text]) => splitSql(text));

// Returns true when it had to create the tables. `run(text)` executes one statement.
export async function ensureSchema(sql) {
  const [row] = await sql`SELECT to_regclass(${'public.' + NEWEST_TABLE}) IS NOT NULL AS ready`;
  if (!row || row.ready) return false;
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended('vehicle-radar:schema', 0))`,
    ...schemaStatements().map(s => sql(s, [])),
  ]);
  console.log('[schema] business workspace tables created');
  return true;
}
