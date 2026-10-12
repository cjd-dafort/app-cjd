import { HttpBackend, HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ApiBaseBackend } from './api-base';

function recorder(): { backend: HttpBackend; urls: string[] } {
  const urls: string[] = [];
  return {
    urls,
    backend: {
      handle: (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
        urls.push(request.urlWithParams);
        return of(new HttpResponse({ status: 200 }));
      },
    },
  };
}

describe('ApiBaseBackend', () => {
  it('préfixe les appels /api par l’adresse interne de l’API', () => {
    const { backend, urls } = recorder();
    new ApiBaseBackend(backend, 'http://api:8080')
      .handle(new HttpRequest('GET', '/api/public/hero?lang=fr'))
      .subscribe();
    expect(urls).toEqual(['http://api:8080/api/public/hero?lang=fr']);
  });

  it('remplace l’origine d’une adresse déjà rendue absolue par le rendu serveur', () => {
    const { backend, urls } = recorder();
    new ApiBaseBackend(backend, 'http://api:8080')
      .handle(new HttpRequest('GET', 'https://exemple.org/api/public/hero?lang=fr'))
      .subscribe();
    expect(urls).toEqual(['http://api:8080/api/public/hero?lang=fr']);
  });

  it('laisse les adresses relatives sans adresse interne (ng serve)', () => {
    const { backend, urls } = recorder();
    new ApiBaseBackend(backend, '').handle(new HttpRequest('GET', '/api/public/hero')).subscribe();
    expect(urls).toEqual(['/api/public/hero']);
  });

  it('ne touche pas aux autres adresses', () => {
    const { backend, urls } = recorder();
    new ApiBaseBackend(backend, 'http://api:8080')
      .handle(new HttpRequest('GET', '/fonts/a.woff2'))
      .subscribe();
    expect(urls).toEqual(['/fonts/a.woff2']);
  });

  it('ne touche pas non plus aux ressources d’un autre site dont le chemin commence par /api', () => {
    const { backend, urls } = recorder();
    new ApiBaseBackend(backend, 'http://api:8080')
      .handle(new HttpRequest('GET', 'https://cdn.exemple.org/apiary/x'))
      .subscribe();
    expect(urls).toEqual(['https://cdn.exemple.org/apiary/x']);
  });
});
