import { HttpBackend, HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ApiBaseBackend, visitorAddress } from './api-base';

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

  it('transmet l’adresse du visiteur à l’API interne seulement (SPEC 021)', () => {
    const headers: (string | null)[] = [];
    const backend: HttpBackend = {
      handle: (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
        headers.push(request.headers.get('X-Forwarded-For'));
        return of(new HttpResponse({ status: 200 }));
      },
    };
    const api = new ApiBaseBackend(backend, 'http://api:8080', '203.0.113.7');
    api.handle(new HttpRequest('GET', '/api/public/cards/K7QF3M9PX2TA')).subscribe();
    api.handle(new HttpRequest('GET', 'https://ailleurs.org/x')).subscribe();
    expect(headers).toEqual(['203.0.113.7', null]);
  });

  it('ne garde de X-Forwarded-For qu’une adresse bien formée', () => {
    expect(visitorAddress('203.0.113.7, 10.0.0.2')).toBe('203.0.113.7');
    expect(visitorAddress('2001:db8::1')).toBe('2001:db8::1');
    expect(visitorAddress('<script>')).toBeNull();
    expect(visitorAddress(null)).toBeNull();
  });
});
