// SPEC 028 : sert le site construit (SSR) sur le port 4200 et relaie /api et /media vers l'API, comme Caddy en
// production (le serveur de rendu ne le fait pas ; en développement c'est `ng serve`, via proxy.conf.json).
//
// Usage : npm run build && node e2e/serve-site-dist.mjs   (PORT, SSR_PORT, API_URL modifiables)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { relay } from './relay.mjs';

const PORT = Number(process.env.PORT ?? 4200);
const SSR = new URL(`http://localhost:${process.env.SSR_PORT ?? 4000}`);
const API = new URL(process.env.API_URL ?? 'http://localhost:8080');

const ssr = spawn(
  process.execPath,
  [fileURLToPath(new URL('../dist/site/server/server.mjs', import.meta.url))],
  {
    stdio: 'inherit',
    env: { ...process.env, PORT: SSR.port, API_INTERNAL_URL: API.origin },
  },
);
ssr.on('exit', (code) => process.exit(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    ssr.kill(signal);
    process.exit(0);
  });
}

createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  relay(path.startsWith('/api/') || path.startsWith('/media/') ? API : SSR, req, res);
}).listen(PORT, 'localhost', () => console.log(`Site (build) sur http://localhost:${PORT}/fr`));
