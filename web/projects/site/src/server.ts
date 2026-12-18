import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import compression from 'compression';
import express from 'express';
import { isPreview } from './app/hero/preview-url';
import { isCacheablePage } from './app/shared/page-cache';
import { isCardVerification, verificationPath } from './app/shared/card-verification';
import { preferredLanguage } from './app/shared/preferred-language';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Compression des réponses (SPEC 008, SC-001) : le serveur de rendu est mesuré seul par Lighthouse CI (« mobile 4G lente »)
 * et peut être déployé sans proxy ; derrière Caddy (`encode zstd gzip`), une réponse déjà encodée n'est pas recompressée.
 */
app.use(compression());

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * « / » : redirige vers /ar si le navigateur préfère l'arabe, sinon vers /fr (SPEC 008, US1).
 */
app.get('/', (req, res) => {
  res.redirect(302, `/${preferredLanguage(req.headers['accept-language'])}`);
});

/**
 * Adresse courte du QR code d'une carte (SPEC 021, FR-004) : `/v/<code>` mène à la page de vérification dans la langue
 * préférée du navigateur. Jamais mise en cache, jamais indexée, sans Referer (le code est personnel).
 */
app.get('/v/:code', (req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
    'Referrer-Policy': 'no-referrer',
  });
  res.redirect(
    302,
    verificationPath(preferredLanguage(req.headers['accept-language']), req.params.code),
  );
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => {
      if (!response) {
        return next();
      }
      // Aperçu de l'accroche (SPEC 004, R-04) : jamais mis en cache, jamais indexé, même par un intermédiaire.
      if (isPreview(req.url)) {
        response.headers.set('Cache-Control', 'private, no-store');
        response.headers.set('X-Robots-Tag', 'noindex');
        // Le jeton est dans l'adresse : il ne doit pas partir dans l'en-tête Referer vers les médias (revue sécurité).
        response.headers.set('Referrer-Policy', 'no-referrer');
      } else if (isCardVerification(req.url)) {
        // Vérification d'une carte (SPEC 021) : chaque affichage compte, l'adresse porte un code personnel.
        response.headers.set('Cache-Control', 'no-store');
        response.headers.set('X-Robots-Tag', 'noindex');
        response.headers.set('Referrer-Policy', 'no-referrer');
      } else if (isCacheablePage(req.url, response.status, response.headers)) {
        // Pages /fr et /ar rendues avec succès (SPEC 008, R-06) : une minute de cache, puis revalidation en arrière-plan.
        response.headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=600');
      }
      return writeResponseToNodeResponse(response, res);
    })
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
