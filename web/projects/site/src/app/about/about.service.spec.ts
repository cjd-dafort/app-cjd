import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ABOUT_EMPTY, FIELDS_ABOUT } from './about.models';
import { aboutResolver } from './about.resolver';
import { AboutService } from './about.service';

function route(lang: string): ActivatedRouteSnapshot {
  return { paramMap: convertToParamMap({ lang }) } as ActivatedRouteSnapshot;
}

describe('AboutService et aboutResolver', () => {
  it('lit /api/public/about dans la langue demandée', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const result = firstValueFrom(TestBed.inject(AboutService).read('ar'));
    const request = http.expectOne('/api/public/about?lang=ar');
    request.flush({ ...ABOUT_EMPTY, title: 'عنوان' });
    expect((await result).title).toBe('عنوان');
  });

  it('retombe sur un bloc vide quand l’API est injoignable', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const result = firstValueFrom(
      TestBed.runInInjectionContext(() => aboutResolver(route('fr'), {} as never)) as never,
    );
    http.expectOne('/api/public/about?lang=fr').error(new ProgressEvent('error'));
    expect(await result).toEqual(ABOUT_EMPTY);
  });

  it('expose exactement les champs du contrat about-api.yaml', () => {
    expect([...FIELDS_ABOUT].sort()).toEqual(Object.keys(ABOUT_EMPTY).sort());
  });
});
