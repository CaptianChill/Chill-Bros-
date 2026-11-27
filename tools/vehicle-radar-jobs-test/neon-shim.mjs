// Test-only stand-in for @neondatabase/serverless that runs queries through a local `psql`.
// Values are rendered as escaped SQL literals; this file is never deployed.
import { execFileSync } from 'node:child_process';

const lit = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('bad number'); return String(v); }
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (v instanceof Date) return lit(v.toISOString());
  if (Array.isArray(v)) return v.length ? `ARRAY[${v.map(lit).join(',')}]` : "'{}'";
  if (typeof v === 'object') return lit(JSON.stringify(v));
  return `'${String(v).replace(/'/g, "''")}'`;
};
const render = ({ strings, values }) => strings.reduce((s, str, i) => s + str + (i < values.length ? lit(values[i]) : ''), '');
const wrap = (q) => (/^\s*(select|with)\b/i.test(q) || (/^\s*(insert|update|delete)\b/i.test(q) && /\breturning\b/i.test(q)))
  ? `\\echo @@R\nWITH __q AS (${q}) SELECT coalesce(json_agg(__q), '[]')::jsonb FROM __q;`
  : `\\echo @@R\n${q};\nSELECT '[]'::jsonb;`;
function run(queries, tx) {
  const script = (tx ? 'BEGIN;\n' : '') + queries.map((q) => wrap(render(q))).join('\n') + (tx ? '\nCOMMIT;\n' : '\n');
  let out;
  try {
    out = execFileSync('psql', ['-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', process.env.TEST_PG_URL], { input: script, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (e) { if (process.env.SHIM_DEBUG) console.error(String(e.stderr), script); const err = new Error(String(e.stderr || e.message)); err.code = 'PSQL'; throw err; }
  return out.split('@@R\n').slice(1).map((chunk) => JSON.parse(chunk.trim().split('\n').filter(Boolean).pop()));
}
export const neonConfig = {};
export function neon() {
  const sql = (strings, ...values) => {
    const q = { strings, values };
    const p = { __q: q, then: (ok, bad) => Promise.resolve().then(() => run([q], false)[0]).then(ok, bad), catch: (bad) => p.then(undefined, bad) };
    return p;
  };
  sql.transaction = async (list) => run(list.map((x) => x.__q), true);
  return sql;
}
