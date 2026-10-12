import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { catchError, of, tap, throwError } from 'rxjs';
import { ApiHealth } from './api-health';

/** Durée pendant laquelle la dernière réponse connue peut remplacer une API en panne. */
export const LAST_KNOWN_TTL_MS = 24 * 60 * 60 * 1000;
/** Nombre maximal de réponses gardées en mémoire (borne la taille du processus). */
export const LAST_KNOWN_MAX = 200;

interface Memory {
  body: unknown;
  at: number;
}

/** Dernières réponses publiques réussies, par adresse : mémoire du processus du serveur de rendu, jamais partagée avec le navigateur. */
const memory = new Map<string, Memory>();
/** Dernier lien WhatsApp connu par langue : utile à la page de maintenance, sans limite de durée. */
const lastWhatsApp = new Map<string, string>();

export function resetLastKnown(): void {
  memory.clear();
  lastWhatsApp.clear();
}

export function knownWhatsApp(language: string): string | null {
  return lastWhatsApp.get(language) ?? null;
}

/** Mémorise le téléphone principal d'une réponse « paramètres » (pour le lien de la page de maintenance). */
export function rememberPhone(language: string, body: unknown): void {
  const phone = (body as { settings?: Record<string, { value?: string }> } | null)?.settings?.[
    'main_phone'
  ]?.value;
  if (phone) {
    lastWhatsApp.set(language, phone);
  }
}

function isPublicRead(url: string): boolean {
  return url.includes('/api/public/') && !url.includes('preview=');
}

/**
 * Dernier contenu connu (SPEC 008, FR-014, R-05) — côté serveur seulement : mémorise chaque lecture publique réussie ;
 * si l'API échoue, ressert la dernière version (au plus 24 h) ; sans version en mémoire, l'échec est noté dans
 * `ApiHealth` et propagé. Un aperçu n'est jamais mémorisé.
 */
export const lastKnownInterceptor: HttpInterceptorFn = (request, next) => {
  if (
    !isPlatformServer(inject(PLATFORM_ID)) ||
    request.method !== 'GET' ||
    !isPublicRead(request.urlWithParams)
  ) {
    return next(request);
  }
  const health = inject(ApiHealth);
  const key = request.urlWithParams;
  return next(request).pipe(
    tap((event) => {
      if (event instanceof HttpResponse && event.status === 200) {
        memory.delete(key);
        memory.set(key, { body: event.body, at: Date.now() });
        if (memory.size > LAST_KNOWN_MAX) {
          memory.delete(memory.keys().next().value as string);
        }
        if (key.includes('/api/public/settings')) {
          rememberPhone(request.params.get('lang') ?? '', event.body);
        }
      }
    }),
    catchError((error) => {
      const hit = memory.get(key);
      // Une réponse 4xx (langue inconnue…) est légitime : seule une panne (réseau, 5xx) justifie l'ancienne version.
      const outage =
        !(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500;
      if (outage && hit && Date.now() - hit.at <= LAST_KNOWN_TTL_MS) {
        return of(new HttpResponse({ body: hit.body, status: 200, url: request.url }));
      }
      health.markFailed(request.url.slice(request.url.indexOf('/api/public/')).split('?')[0]);
      return throwError(() => error);
    }),
  );
};
