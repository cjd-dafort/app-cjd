import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ParametresService, URL_API } from './parametres.service';

describe('ParametresService', () => {
  it('lit les paramètres publics dans la langue demandée', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    let recu: unknown;

    TestBed.inject(ParametresService)
      .lire('ar')
      .subscribe((p) => (recu = p));

    const requete = http.expectOne('/api/public/parametres?lang=ar');
    expect(requete.request.method).toBe('GET');
    requete.flush({ parametres: { don_bankily: { repere: '[NUMÉRO BANKILY]' } } });
    expect(recu).toEqual({ parametres: { don_bankily: { repere: '[NUMÉRO BANKILY]' } } });
    http.verify();
  });

  it('préfixe l’adresse de l’API pour le rendu serveur', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: URL_API, useValue: 'http://api:8080' },
      ],
    });
    const http = TestBed.inject(HttpTestingController);

    TestBed.inject(ParametresService).lire('fr').subscribe();

    http.expectOne('http://api:8080/api/public/parametres?lang=fr').flush({ parametres: {} });
    http.verify();
  });
});
