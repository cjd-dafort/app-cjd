import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { TransparencyService } from './transparency.service';
import { publicTransparency } from './transparency.testing';

describe('TransparencyService', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lit la synthèse publiée dans la langue', async () => {
    const result = firstValueFrom(TestBed.inject(TransparencyService).read('ar'));
    http.expectOne('/api/public/transparency?lang=ar').flush(publicTransparency());
    expect((await result)!.label).toBe('2025-2026');
  });

  it('transmet le jeton d’aperçu', async () => {
    const result = firstValueFrom(TestBed.inject(TransparencyService).read('fr', 'jeton'));
    http
      .expectOne('/api/public/transparency?lang=fr&preview=jeton')
      .flush(publicTransparency({ preview: true }));
    expect((await result)!.preview).toBe(true);
  });

  it('sans synthèse (404) : null, la section est absente', async () => {
    const result = firstValueFrom(TestBed.inject(TransparencyService).read('fr'));
    http
      .expectOne('/api/public/transparency?lang=fr')
      .flush({}, { status: 404, statusText: 'Not Found' });
    expect(await result).toBeNull();
  });
});
