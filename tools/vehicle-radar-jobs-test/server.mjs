// Local-only UI server for the jobs flow (static files + API handlers over the psql shim).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jobs from '../../sites/vehicle-radar/api/jobs.js';
import doc from '../../sites/vehicle-radar/api/doc.js';
import portal from '../../sites/vehicle-radar/api/portal.js';
process.env.DATABASE_URL = 'postgres://shim';
const root = fileURLToPath(new URL('../../sites/vehicle-radar/', import.meta.url));
const api = { jobs, doc, portal };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const m = url.pathname.match(/^\/api\/(\w+)$/);
  if (m && api[m[1]]) {
    let raw = ''; for await (const c of req) raw += c;
    const out = { statusCode: 200, setHeader: (k, v) => res.setHeader(k, v), status(s) { this.statusCode = s; return this; }, json(d) { res.writeHead(this.statusCode, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); } };
    return api[m[1]]({ method: req.method, headers: req.headers, body: raw, socket: req.socket }, out);
  }
  let p = url.pathname;
  if (p.startsWith('/p/')) p = '/portal.html'; else if (p.startsWith('/d/')) p = '/doc.html'; else if (!extname(p)) p += '.html';
  const file = resolve(root, '.' + p);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404); res.end('not found'); }
}).listen(8790, '127.0.0.1', () => console.log('http://127.0.0.1:8790'));
