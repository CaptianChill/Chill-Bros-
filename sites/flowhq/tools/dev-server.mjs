// Local dev harness: serves public/ and runs api/index.js like Vercel does, with vercel.json's headers.
// Usage: DATABASE_URL=... FLOWHQ_SETUP_TOKEN=dev-setup-token node tools/dev-server.mjs [port]
// Then: node tests/api.test.mjs http://localhost:4310
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pub = join(root, 'public');
const port = Number(process.argv[2]) || 4310;
const { default: handler } = await import(pathToFileURL(join(root, 'api/index.js')).href);
const cfg = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.json': 'application/json' };
const headersFor = path => cfg.headers.filter(h => new RegExp('^' + h.source.replace(/\(\.\*\)/g, '.*') + '$').test(path)).flatMap(h => h.headers);

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  for (const { key, value } of headersFor(url.pathname)) res.setHeader(key, value);
  if (url.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    req.headers['x-forwarded-host'] = `localhost:${port}`;
    if (req.headers.origin) req.headers.origin = req.headers.origin.replace(/^http:/, 'https:');
    req.rawBody = raw;
    try { req.body = raw && String(req.headers['content-type']).startsWith('application/json') ? JSON.parse(raw) : raw; } catch { req.body = raw; }
    res.status = c => { res.statusCode = c; return res; };
    res.send = d => { res.end(d); return res; };
    res.json = d => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(d)); return res; };
    return handler(req, res);
  }
  let file = normalize(join(pub, decodeURIComponent(url.pathname)));
  if (!file.startsWith(pub)) { res.statusCode = 403; return res.end(); }
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); } catch { if (!extname(file)) file += '.html'; }
  try { const body = await readFile(file); res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream'); res.end(body); }
  catch { res.statusCode = 404; res.end('Not found'); }
}).listen(port, () => console.log(`FlowHQ dev server on http://localhost:${port}`));
