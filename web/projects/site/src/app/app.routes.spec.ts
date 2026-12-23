import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap, RouterStateSnapshot } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom, Observable } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { otherLanguageResolver } from './app.routes';
import { configureTranslation } from './testing/render';

describe('otherLanguageResolver (SPEC 008.2)', () => {
  const resolve = (platform: 'server' | 'browser') => {
    configureTranslation([{ provide: PLATFORM_ID, useValue: platform }]);
    const route = { paramMap: convertToParamMap({ lang: 'fr' }) } as ActivatedRouteSnapshot;
    return firstValueFrom(
      TestBed.runInInjectionContext(() =>
        otherLanguageResolver(route, {} as RouterStateSnapshot),
      ) as Observable<unknown>,
    );
  };

  it('charge l’autre langue avant le rendu serveur : la page de maintenance affiche les deux', async () => {
    await resolve('server');
    expect(TestBed.inject(TranslocoService).translate('maintenance.title', {}, 'ar')).toContain(
      'سيعود الموقع',
    );
  });

  it('ne télécharge rien de plus dans le navigateur', async () => {
    expect(await resolve('browser')).toBeNull();
  });
});
