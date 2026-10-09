import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { URL_API } from '../settings/settings.service';
import { HeroService } from './hero.service';

describe('HeroService (site)', () => {
  function install(extra: object[] = []) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...extra],
    });
    return { http: TestBed.inject(HttpTestingController), service: TestBed.inject(HeroService) };
  }

  it('lit l’accroche publiée dans la langue demandée', () => {
    const { http, service } = install();
    let received: unknown;

    service.read('ar').subscribe((a) => (received = a));

    const httpRequest = http.expectOne('/api/public/hero?lang=ar');
    expect(httpRequest.request.method).toBe('GET');
    httpRequest.flush({ title: null, preview: false });
    expect(received).toEqual({ title: null, preview: false });
    http.verify();
  });

  it('transmet le jeton d’aperçu', () => {
    const { http, service } = install();

    service.read('fr', 'abc.def').subscribe();

    const httpRequest = http.expectOne('/api/public/hero?lang=fr&preview=abc.def');
    expect(httpRequest.request.method).toBe('GET');
    httpRequest.flush({ preview: true });
    http.verify();
  });

  it('ne met jamais un aperçu dans le cache de transfert du rendu serveur', () => {
    const { http, service } = install();

    service.read('fr', 'abc.def').subscribe();
    service.read('fr').subscribe();

    const preview = http.expectOne('/api/public/hero?lang=fr&preview=abc.def');
    const published = http.expectOne('/api/public/hero?lang=fr');
    expect(preview.request.transferCache).toBe(false);
    expect(published.request.transferCache).not.toBe(false);
    preview.flush({});
    published.flush({});
    http.verify();
  });

  it('préfixe l’adresse de l’API pour le rendu serveur', () => {
    const { http, service } = install([{ provide: URL_API, useValue: 'http://api:8080' }]);

    service.read('fr').subscribe();

    http.expectOne('http://api:8080/api/public/hero?lang=fr').flush({});
    http.verify();
  });
});
