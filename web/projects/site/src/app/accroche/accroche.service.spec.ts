import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { URL_API } from '../parametres/parametres.service';
import { AccrocheService } from './accroche.service';

describe('AccrocheService (site)', () => {
  function installer(extra: object[] = []) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ...extra],
    });
    return { http: TestBed.inject(HttpTestingController), service: TestBed.inject(AccrocheService) };
  }

  it('lit l’accroche publiée dans la langue demandée', () => {
    const { http, service } = installer();
    let recu: unknown;

    service.lire('ar').subscribe((a) => (recu = a));

    const requete = http.expectOne('/api/public/accroche?lang=ar');
    expect(requete.request.method).toBe('GET');
    requete.flush({ titre: null, apercu: false });
    expect(recu).toEqual({ titre: null, apercu: false });
    http.verify();
  });

  it('transmet le jeton d’aperçu', () => {
    const { http, service } = installer();

    service.lire('fr', 'abc.def').subscribe();

    const requete = http.expectOne('/api/public/accroche?lang=fr&apercu=abc.def');
    expect(requete.request.method).toBe('GET');
    requete.flush({ apercu: true });
    http.verify();
  });

  it('ne met jamais un aperçu dans le cache de transfert du rendu serveur', () => {
    const { http, service } = installer();

    service.lire('fr', 'abc.def').subscribe();
    service.lire('fr').subscribe();

    const apercu = http.expectOne('/api/public/accroche?lang=fr&apercu=abc.def');
    const publie = http.expectOne('/api/public/accroche?lang=fr');
    expect(apercu.request.transferCache).toBe(false);
    expect(publie.request.transferCache).not.toBe(false);
    apercu.flush({});
    publie.flush({});
    http.verify();
  });

  it('préfixe l’adresse de l’API pour le rendu serveur', () => {
    const { http, service } = installer([{ provide: URL_API, useValue: 'http://api:8080' }]);

    service.lire('fr').subscribe();

    http.expectOne('http://api:8080/api/public/accroche?lang=fr').flush({});
    http.verify();
  });
});
