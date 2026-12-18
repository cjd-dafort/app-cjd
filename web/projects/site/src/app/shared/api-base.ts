import { HttpBackend, HttpEvent, HttpRequest } from '@angular/common/http';
import { Observable } from 'rxjs';

/**
 * Backend HTTP du rendu serveur : préfixe les appels `/api/…` par l'adresse interne de l'API (`API_INTERNAL_URL`, ex.
 * `http://api:8080`). Il agit <b>sous</b> tous les intercepteurs, dont le cache de transfert d'Angular : celui-ci voit
 * l'adresse relative `/api/…`, la même que dans le navigateur, et reconnaît donc la requête déjà faite par le serveur.
 * Avec une adresse absolue côté serveur, les clés différeraient : le navigateur referait tous les appels (contenu en
 * double, LCP dégradé). L'adresse interne n'apparaît pas non plus dans le HTML rendu.
 */
export class ApiBaseBackend implements HttpBackend {
  constructor(
    private readonly inner: HttpBackend,
    private readonly base: string,
    /** Adresse du visiteur (SPEC 021) : sans elle, l'API verrait tous les visiteurs sous l'adresse du conteneur `site`. */
    private readonly visitor: string | null = null,
  ) {}

  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const path = this.base ? apiPath(request.url) : null;
    if (!path) {
      return this.inner.handle(request);
    }
    return this.inner.handle(
      request.clone({
        url: this.base + path,
        setHeaders: this.visitor ? { 'X-Forwarded-For': this.visitor } : {},
      }),
    );
  }
}

/**
 * Adresse du visiteur d'après l'en-tête `X-Forwarded-For` que Caddy pose (il écarte celui envoyé par le client) :
 * première entrée, chiffres, lettres hexadécimales, points et deux-points seulement ; `null` sinon. Elle sert à la
 * limite de 20 vérifications par minute et par adresse (SPEC 021, R-06) ; elle n'est ni journalisée ni enregistrée.
 */
export function visitorAddress(forwarded: string | null | undefined): string | null {
  const first = forwarded?.split(',')[0]?.trim() ?? '';
  return /^[0-9A-Fa-f.:]{2,45}$/.test(first) ? first : null;
}

/**
 * Chemin `/api/…` d'une adresse, qu'elle soit relative ou déjà rendue absolue par le rendu serveur d'Angular (qui préfixe
 * l'adresse relative par l'origine de la requête entrante) ; `null` pour toute autre adresse.
 */
function apiPath(url: string): string | null {
  if (url.startsWith('/api/')) {
    return url;
  }
  return /^https?:\/\/[^/]+(\/api\/.*)$/.exec(url)?.[1] ?? null;
}
