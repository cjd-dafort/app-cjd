import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { AFFICHAGE_VIDE, AffichageAccroche } from './accroche.models';
import { accrocheResolver } from './accroche.resolver';

function route(lang: string, apercu: string | null): ActivatedRouteSnapshot {
  return {
    paramMap: convertToParamMap({ lang }),
    queryParamMap: convertToParamMap(apercu ? { apercu } : {}),
  } as ActivatedRouteSnapshot;
}

describe('accrocheResolver', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  const resoudre = (r: ActivatedRouteSnapshot) =>
    TestBed.runInInjectionContext(() => accrocheResolver(r, {} as never)) as Observable<AffichageAccroche>;

  it('charge l’accroche publiée de la langue de la route', async () => {
    const attente = firstValueFrom(resoudre(route('ar', null)));
    http.expectOne('/api/public/accroche?lang=ar').flush({ ...AFFICHAGE_VIDE, titre: 'عنوان' });

    expect((await attente).titre).toBe('عنوان');
    http.verify();
  });

  it('transmet le jeton d’aperçu de l’adresse', async () => {
    const attente = firstValueFrom(resoudre(route('fr', 'abc.def')));
    http.expectOne('/api/public/accroche?lang=fr&apercu=abc.def').flush({ ...AFFICHAGE_VIDE, apercu: true });

    expect((await attente).apercu).toBe(true);
    http.verify();
  });

  it('affiche des repères plutôt que de casser la page quand l’API est injoignable', async () => {
    const attente = firstValueFrom(resoudre(route('fr', null)));
    http.expectOne('/api/public/accroche?lang=fr').flush('erreur', { status: 503, statusText: 'Indisponible' });

    expect(await attente).toEqual(AFFICHAGE_VIDE);
    http.verify();
  });
});
