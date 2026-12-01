import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { neonConfig, neon } from '../../sites/vehicle-radar/node_modules/@neondatabase/serverless/index.mjs';
import lead from '../../sites/vehicle-radar/api/lead.js';
import owner from '../../sites/vehicle-radar/api/owner.js';
import portal from '../../sites/vehicle-radar/api/portal.js';

const root = fileURLToPath(new URL('../../sites/vehicle-radar', import.meta.url));
const real = process.env.VR_USE_REAL_NEON === '1';
if(real && !process.env.DATABASE_URL) throw new Error('QA DATABASE_URL is required');
const actual = real ? neon(process.env.DATABASE_URL) : null;
const pg = real ? { exec: q=>actual(q,[]), query:async(q,params=[])=>({rows:await actual(q,params)}) } : new PGlite(process.env.VR_FIXTURE_DIR || 'memory://');
if(!real){
await pg.exec(`
  CREATE TABLE IF NOT EXISTS buyers (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz DEFAULT now(),
    active boolean DEFAULT true, business_name text NOT NULL, contact_name text, phone text, email text,
    services text[] DEFAULT ARRAY['PPF','Vinyl'], token text NOT NULL UNIQUE, notes text
  );
  CREATE TABLE IF NOT EXISTS leads (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(),
    kind text DEFAULT 'local', name text NOT NULL, phone text NOT NULL, email text, company text,
    fleet_size text, vehicle_types text, vehicle text, service text, coverage text, timeline text,
    zip text, notes text, source text, consent boolean NOT NULL, buyer_id integer REFERENCES buyers(id),
    assigned_at timestamptz, status text DEFAULT 'new', buyer_status text DEFAULT 'new', buyer_notes text, owner_notes text
  );
  CREATE TABLE IF NOT EXISTS prospects (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(), name text NOT NULL, score text DEFAULT 'B',
    need text, type text, service text DEFAULT 'PPF + Vinyl', contact jsonb DEFAULT '[]'::jsonb,
    why jsonb DEFAULT '[]'::jsonb, pitch jsonb DEFAULT '[]'::jsonb, script text, value text, source_note text,
    owner_status text DEFAULT 'new', owner_notes text, found_by text DEFAULT 'AI research'
  );
  CREATE TABLE IF NOT EXISTS assignments (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, assigned_at timestamptz DEFAULT now(),
    prospect_id integer NOT NULL REFERENCES prospects(id) ON DELETE CASCADE,
    buyer_id integer NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
    buyer_status text DEFAULT 'new', buyer_notes text, UNIQUE(prospect_id, buyer_id)
  );
  INSERT INTO buyers (business_name, contact_name, token, phone, email)
    VALUES ('V Performance', 'Test V Owner', 'synthetic-vehicle-radar-vp-owner', '(210) 555-0199', 'shop@example.test'), ('Sample Shop', 'Test Second Owner', 'synthetic-vehicle-radar-other-owner', NULL, NULL)
    ON CONFLICT (token) DO NOTHING;
`);
// VR_SKIP_MIGRATIONS=1 starts with only the base tables, like a fresh production database, so the
// owner console's first sign-in has to create the workspace tables itself.
if (process.env.VR_SKIP_MIGRATIONS !== '1') for (const file of (await readdir(resolve(root,'migrations'))).filter(f=>f.endsWith('.sql')).sort()) {
  await pg.exec(await readFile(resolve(root,'migrations',file),'utf8'));
}
}
const trusted = await pg.query("SELECT id FROM buyers WHERE business_name = 'V Performance'");
if(!trusted.rows.length)throw new Error('Seed isolated QA business before starting real-Neon fixture');
if(!real)process.env.DATABASE_URL = 'postgresql://test:test@test.test/test';
process.env.VPERFORMANCE_BUYER_ID = String(trusted.rows[0].id);
process.env.ADMIN_PIN = 'synthetic-admin-test-pin';
const parsers = Object.fromEntries([16, 20, 21, 23, 25, 1009, 1114, 1184, 114, 3802].map(id => [id, x => x]));
async function wire(client, statement) {
  const r = await client.query(statement.query, statement.params, { rowMode: 'array', parsers });
  return { ...r, rowCount: r.affectedRows ?? r.rows.length };
}
if(!real)neonConfig.fetchFunction = async (_url, request) => {
  const statement = JSON.parse(request.body);
  try {
    if (statement.queries) {
      const results = await pg.transaction(async tx => {
        const batch = [];
        for (const pending of statement.queries) batch.push(await wire(tx, pending));
        return batch;
      });
      return Response.json({ results });
    }
    return Response.json(await wire(pg, statement));
  } catch (error) {
    console.error(error.message);
    return Response.json({ message: error.message, code: error.code }, { status: 400 });
  }
};

const actions = { '/api/lead': lead, '/api/owner': owner, '/api/portal': portal };
// Opt-in fake Square sandbox for payment-ledger tests (VR_FAKE_SQUARE=1). Never reaches Square.
if (process.env.VR_FAKE_SQUARE === '1') {
  const buyerId = String(trusted.rows[0].id);
  process.env.SQUARE_SANDBOX_MERCHANTS_JSON = JSON.stringify({ [buyerId]: { access_token: 'fake', location_id: 'LOC1', merchant_id: 'MER1' } });
  process.env.SQUARE_SANDBOX_WEBHOOK_SIGNATURE_KEY = 'fake-signature-key';
  process.env.SQUARE_SANDBOX_WEBHOOK_URL = 'https://fixture.test/api/square-webhook';
  // BookedUp's own (fake) Square account for shop bills.
  process.env.BOOKEDUP_SQUARE_SANDBOX_JSON = JSON.stringify({ access_token: 'fake-platform', location_id: 'LOC2', merchant_id: 'MER2' });
  const orders = new Map(); let n = 0;
  const realFetch = globalThis.fetch;
  globalThis.fakeSquarePayments = new Map();
  globalThis.fakeSquarePaid = new Set();
  globalThis.fakeSquareOrders = orders;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (!u.startsWith('https://connect.squareupsandbox.com')) return realFetch(url, init);
    const path = u.slice('https://connect.squareupsandbox.com'.length);
    const platform = String(init.headers?.Authorization || '').endsWith('fake-platform');
    const mer = platform ? 'MER2' : 'MER1', loc = platform ? 'LOC2' : 'LOC1';
    if (path === '/v2/merchants/me') return Response.json({ merchant: { id: mer } });
    if (path.startsWith('/v2/locations/')) return Response.json({ location: { merchant_id: mer, status: 'ACTIVE', currency: 'USD' } });
    if (path === '/v2/online-checkout/payment-links') { const b = JSON.parse(init.body); const order_id = 'ORD' + (++n); orders.set(order_id, { amount: b.quick_pay.price_money.amount, loc: b.quick_pay.location_id, redirect: b.checkout_options?.redirect_url, name: b.quick_pay.name }); return Response.json({ payment_link: { url: 'https://sandbox.square.link/u/' + order_id, order_id } }); }
    // Orders: a payment exists once the test "paid" the order (globalThis.fakeSquarePaid).
    if (path.startsWith('/v2/orders/')) { const id = decodeURIComponent(path.slice(11)); const o = orders.get(id); if (!o) return Response.json({ errors: [{ code: 'NOT_FOUND' }] }, { status: 404 }); return Response.json({ order: { id, location_id: o.loc, state: globalThis.fakeSquarePaid?.has(id) ? 'COMPLETED' : 'OPEN', tenders: globalThis.fakeSquarePaid?.has(id) ? [{ payment_id: id.replace(/^ORD/, 'PAY') }] : [] } }); }
    if (path.startsWith('/v2/payments/')) { const id = decodeURIComponent(path.slice(13)); const order_id = id.replace(/^PAY/, 'ORD'); const o = orders.get(order_id) || {}; return Response.json({ payment: { id, order_id, location_id: o.loc, status: 'COMPLETED', receipt_url: 'https://squareupsandbox.com/receipt/preview/' + id, amount_money: { amount: o.amount, currency: 'USD' } } }); }
    return Response.json({ errors: [{ code: 'NOT_FOUND' }] }, { status: 404 });
  };
}
for (const name of ['audit','onboarding','business','customer','payments','square-checkout','square-webhook','shop','bill','daily','scan']) {
  try { actions[`/api/${name}`]=(await import(`../../sites/vehicle-radar/api/${name}.js`)).default; }
  catch (error) { if(error.code!=='ERR_MODULE_NOT_FOUND')throw error; }
}
const staticTypes = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json',
};
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const parsed = new URL(req.url, 'http://localhost');
    const { pathname } = parsed;
    req.query = Object.fromEntries(parsed.searchParams);
    if (process.env.VR_FAKE_SQUARE === '1' && pathname === '/__fake-square/pay') { globalThis.fakeSquarePaid.add(parsed.searchParams.get('order')); res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, order: globalThis.fakeSquareOrders.get(parsed.searchParams.get('order')) || null })); return; }
    if (actions[pathname]) {
      let data = '';
      for await (const chunk of req) data += chunk;
      req.body = data || undefined;
      res.status = function (code) { this.statusCode = code; return this; };
      res.json = function (value) {
        this.setHeader('Content-Type', 'application/json');
        this.end(JSON.stringify(value));
      };
      await actions[pathname](req, res);
      return;
    }
    if (pathname === '/' || pathname === '/admin') {
      res.writeHead(307, { Location: pathname === '/' ? '/vperformance' : '/owner' }).end();
      return;
    }
    // The public V Performance site lives in vperformance/ (Vercel cleanUrls serves /vperformance and /vperformance/quote).
    const file = /^\/p\/[^/]+$/.test(pathname) ? '/portal.html'
      : /^\/s\/[a-z0-9-]+(?:\/quote)?$/.test(pathname) ? '/shop.html'
      : pathname === '/vperformance' ? '/vperformance/index.html'
      : /^\/vperformance\/[\w-]+$/.test(pathname) ? `${pathname}.html`
      : extname(pathname) ? pathname : `${pathname}.html`;
    if (!/^(?:\/(?:vperformance|index|owner|portal|business|customer|audit|onboarding|shop|bill)\.html|\/vperformance\/[\w-]+\.(?:html|css|js)|\/img\/[\w.-]+|\/brand\/[\w./-]+|\/[\w-]+\.(?:css|js|webmanifest|png|webp))$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    const path = resolve(root, `.${file}`);
    if (!path.startsWith(`${root}${sep}`)) throw new Error('outside root');
    const payload = await readFile(path);
    res.writeHead(200, { 'Content-Type': staticTypes[extname(path)] || 'application/octet-stream' }).end(payload);
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});
const port = Number(process.env.VR_FIXTURE_PORT || 8764);
server.listen(port, '127.0.0.1', () => {
  const origin = `http://127.0.0.1:${port}`;
  console.log(`V Performance demo ${origin}/vperformance`);
  console.log(`Demo owner portal ${origin}/p/synthetic-vehicle-radar-vp-owner`);
  console.log(`Demo admin ${origin}/owner (PIN: ${process.env.ADMIN_PIN})`);
});
