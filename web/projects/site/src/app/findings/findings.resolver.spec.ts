import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { FINDINGS_EMPTY, FindingsDisplay } from './findings.models';
import { findingsResolver } from './findings.resolver';

function route(lang: string, preview: string | null): ActivatedRouteSnapshot {
  return {
    paramMap: convertToParamMap({ lang }),
    queryParamMap: convertToParamMap(preview ? { preview } : {}),
  } as ActivatedRouteSnapshot;
}

describe('findingsResolver', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const resolve = (r: ActivatedRouteSnapshot) =>
    TestBed.runInInjectionContext(() =>
      findingsResolver(r, {} as never),
    ) as Observable<FindingsDisplay>;

  it('charge le constat publié de la langue de la route', async () => {
    const result = firstValueFrom(resolve(route('ar', null)));
    http.expectOne('/api/public/findings?lang=ar').flush({ ...FINDINGS_EMPTY, title: 'عنوان' });

    expect((await result).title).toBe('عنوان');
  });

  it('transmet le jeton d’aperçu de l’adresse', async () => {
    const result = firstValueFrom(resolve(route('fr', 'abc.def')));
    http
      .expectOne('/api/public/findings?lang=fr&preview=abc.def')
      .flush({ ...FINDINGS_EMPTY, preview: true });

    expect((await result).preview).toBe(true);
  });

  it('affiche des repères plutôt que de casser la page quand l’API est injoignable', async () => {
    const result = firstValueFrom(resolve(route('fr', null)));
    http
      .expectOne('/api/public/findings?lang=fr')
      .flush('error', { status: 503, statusText: 'Indisponible' });

    expect(await result).toEqual(FINDINGS_EMPTY);
  });
});
