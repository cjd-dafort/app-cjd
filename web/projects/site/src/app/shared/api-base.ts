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
  ) {}

  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const path = this.base ? apiPath(request.url) : null;
    return this.inner.handle(path ? request.clone({ url: this.base + path }) : request);
  }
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
