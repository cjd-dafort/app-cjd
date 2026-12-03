// Sert le backoffice construit (`dist/admin/browser`) comme Caddy en production : sous /admin, compressé (gzip),
// repli sur index.html, et /api, /media relayés vers l'API (8080). Sert à mesurer Lighthouse sur du code de
// production : le serveur de développement d'Angular n'est ni minifié ni compressé (T048, SPEC 013).
//
// Usage : npm run build && node e2e/serve-admin-dist.mjs   (port 4300 ; PORT et API_URL modifiables)
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';

const ROOT = fileURLToPath(new URL('../dist/admin/browser/', import.meta.url));
const PORT = Number(process.env.PORT ?? 4300);
const API = new URL(process.env.API_URL ?? 'http://localhost:8080');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);

function proxy(req, res) {
  const upstream = request(
    { host: API.hostname, port: API.port, path: req.url, method: req.method, headers: req.headers },
    (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(502).end('API injoignable');
  });
  req.pipe(upstream);
}

function serveFile(req, res, path) {
  const ext = extname(path);
  const headers = {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    Vary: 'Accept-Encoding',
  };
  if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' });
    createReadStream(path).pipe(createGzip()).pipe(res);
  } else {
    res.writeHead(200, { ...headers, 'Content-Length': statSync(path).size });
    createReadStream(path).pipe(res);
  }
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/'))
    return proxy(req, res);
  if (!url.pathname.startsWith('/admin')) {
    res.writeHead(302, { Location: '/admin/' }).end();
    return;
  }
  const relative = normalize(decodeURIComponent(url.pathname.slice('/admin'.length))).replace(
    /^(\.\.[/\\])+/,
    '',
  );
  const file = join(ROOT, relative);
  const found = file.startsWith(ROOT) && existsSync(file) && statSync(file).isFile();
  serveFile(req, res, found ? file : join(ROOT, 'index.html'));
}).listen(PORT, () => console.log(`Backoffice (build) sur http://localhost:${PORT}/admin/`));
