// Relais HTTP partagé par les serveurs de pile construite (backoffice et site) : transmet la requête telle quelle.
import { request } from 'node:http';

/** En-têtes propres à une connexion HTTP/1.1, interdits en HTTP/2. */
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-connection',
  'transfer-encoding',
  'upgrade',
]);

export function relay(target, req, res) {
  const headers = Object.fromEntries(
    Object.entries(req.headers).filter(([name]) => !name.startsWith(':') && !HOP_BY_HOP.has(name)),
  );
  headers.host = req.headers[':authority'] ?? req.headers.host;
  const upstream = request(
    { host: target.hostname, port: target.port, path: req.url, method: req.method, headers },
    (answer) => {
      const back = Object.fromEntries(
        Object.entries(answer.headers).filter(([name]) => !HOP_BY_HOP.has(name)),
      );
      res.writeHead(answer.statusCode ?? 502, back);
      answer.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(502).end(`Serveur injoignable : ${target.host}`);
  });
  req.pipe(upstream);
}
