import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { DISPLAY_EMPTY, HeroDisplay } from './hero.models';
import { heroResolver } from './hero.resolver';

function route(lang: string, preview: string | null): ActivatedRouteSnapshot {
  return {
    paramMap: convertToParamMap({ lang }),
    queryParamMap: convertToParamMap(preview ? { preview } : {}),
  } as ActivatedRouteSnapshot;
}

describe('heroResolver', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  const resolve = (r: ActivatedRouteSnapshot) =>
    TestBed.runInInjectionContext(() => heroResolver(r, {} as never)) as Observable<HeroDisplay>;

  it('charge l’accroche publiée de la langue de la route', async () => {
    const wait = firstValueFrom(resolve(route('ar', null)));
    http.expectOne('/api/public/hero?lang=ar').flush({ ...DISPLAY_EMPTY, title: 'عنوان' });

    expect((await wait).title).toBe('عنوان');
    http.verify();
  });

  it('transmet le jeton d’aperçu de l’adresse', async () => {
    const wait = firstValueFrom(resolve(route('fr', 'abc.def')));
    http
      .expectOne('/api/public/hero?lang=fr&preview=abc.def')
      .flush({ ...DISPLAY_EMPTY, preview: true });

    expect((await wait).preview).toBe(true);
    http.verify();
  });

  it('affiche des repères plutôt que de casser la page quand l’API est injoignable', async () => {
    const wait = firstValueFrom(resolve(route('fr', null)));
    http
      .expectOne('/api/public/hero?lang=fr')
      .flush('error', { status: 503, statusText: 'Indisponible' });

    expect(await wait).toEqual(DISPLAY_EMPTY);
    http.verify();
  });
});
