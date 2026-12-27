// Sert le backoffice construit (`dist/admin/browser`) comme Caddy en production : sous /admin, compressé (zstd ou
// gzip, comme `encode zstd gzip`), repli sur index.html, et /api, /media relayés vers l'API (8080). Sert à mesurer
// Lighthouse sur du code de production : le serveur de développement d'Angular n'est ni minifié ni compressé (T048).
//
// Deux écoutes :
// - http://localhost:4300 (HTTP/1.1), attendu par la pile E2E ;
// - https://localhost:4443 (HTTP/2 + TLS, comme Caddy), avec un certificat auto-signé créé au démarrage dans un
//   dossier temporaire (jamais dans le dépôt) ; c'est celle que mesure `npm run lighthouse:admin` (T061).
//
// Écoute la machine locale seulement (le relais atteint l'API de développement).
//
// Usage : npm run build && node e2e/serve-admin-dist.mjs   (PORT, HTTPS_PORT, API_URL modifiables ; HTTPS_PORT=0 : sans TLS)
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createSecureServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip, createZstdCompress } from 'node:zlib';

const ROOT = fileURLToPath(new URL('../dist/admin/browser/', import.meta.url));
const PORT = Number(process.env.PORT ?? 4300);
const HTTPS_PORT = Number(process.env.HTTPS_PORT ?? 4443);
const API = new URL(process.env.API_URL ?? 'http://localhost:8080');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', // module de travail de PDF.js
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);
/** En-têtes propres à une connexion HTTP/1.1, interdits en HTTP/2. */
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-connection',
  'transfer-encoding',
  'upgrade',
]);

function proxy(req, res) {
  const headers = Object.fromEntries(
    Object.entries(req.headers).filter(([name]) => !name.startsWith(':') && !HOP_BY_HOP.has(name)),
  );
  headers.host = req.headers[':authority'] ?? req.headers.host;
  const upstream = request(
    { host: API.hostname, port: API.port, path: req.url, method: req.method, headers },
    (answer) => {
      const back = Object.fromEntries(
        Object.entries(answer.headers).filter(([name]) => !HOP_BY_HOP.has(name)),
      );
      res.writeHead(answer.statusCode ?? 502, back);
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
  const accepted = req.headers['accept-encoding'] ?? '';
  if (COMPRESSIBLE.has(ext) && /\bzstd\b/.test(accepted)) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'zstd' });
    createReadStream(path).pipe(createZstdCompress()).pipe(res);
  } else if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(accepted)) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' });
    createReadStream(path).pipe(createGzip()).pipe(res);
  } else {
    res.writeHead(200, { ...headers, 'Content-Length': statSync(path).size });
    createReadStream(path).pipe(res);
  }
}

function handle(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
    proxy(req, res);
    return;
  }
  if (!url.pathname.startsWith('/admin')) {
    res.writeHead(302, { Location: '/admin/' }).end();
    return;
  }
  let path;
  try {
    path = decodeURIComponent(url.pathname.slice('/admin'.length));
  } catch {
    res.writeHead(400).end('Adresse mal formée');
    return;
  }
  const relative = normalize(path).replace(/^(\.\.[/\\])+/, '');
  const file = join(ROOT, relative);
  const found = file.startsWith(ROOT) && existsSync(file) && statSync(file).isFile();
  serveFile(req, res, found ? file : join(ROOT, 'index.html'));
}

createServer(handle).listen(PORT, 'localhost', () =>
  console.log(`Backoffice (build) sur http://localhost:${PORT}/admin/`),
);

if (HTTPS_PORT > 0) {
  // Certificat de développement à usage unique : créé dans un dossier temporaire, jamais commité.
  const dir = mkdtempSync(join(tmpdir(), 'cjd-tls-'));
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:prime256v1',
      '-nodes',
      '-keyout',
      join(dir, 'key.pem'),
      '-out',
      join(dir, 'cert.pem'),
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=DNS:localhost',
    ],
    { stdio: 'ignore' },
  );
  createSecureServer(
    {
      key: readFileSync(join(dir, 'key.pem')),
      cert: readFileSync(join(dir, 'cert.pem')),
      allowHTTP1: true,
    },
    handle,
  ).listen(HTTPS_PORT, 'localhost', () =>
    console.log(`Backoffice (build, HTTP/2 + TLS) sur https://localhost:${HTTPS_PORT}/admin/`),
  );
}
