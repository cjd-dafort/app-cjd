import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SettingsService, URL_API } from './settings.service';

describe('SettingsService', () => {
  it('lit les paramètres publics dans la langue demandée', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    let received: unknown;

    TestBed.inject(SettingsService)
      .read('ar')
      .subscribe((p) => (received = p));

    const httpRequest = http.expectOne('/api/public/settings?lang=ar');
    expect(httpRequest.request.method).toBe('GET');
    httpRequest.flush({ settings: { donation_bankily: { placeholder: '[NUMÉRO BANKILY]' } } });
    expect(received).toEqual({
      settings: { donation_bankily: { placeholder: '[NUMÉRO BANKILY]' } },
    });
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

    TestBed.inject(SettingsService).read('fr').subscribe();

    http.expectOne('http://api:8080/api/public/settings?lang=fr').flush({ settings: {} });
    http.verify();
  });
});
