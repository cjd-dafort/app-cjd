import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiHealth } from './api-health';
import {
  knownWhatsApp,
  LAST_KNOWN_MAX,
  LAST_KNOWN_TTL_MS,
  lastKnownInterceptor,
  resetLastKnown,
} from './last-known.interceptor';

function setup(platform: 'server' | 'browser') {
  TestBed.configureTestingModule({
    providers: [
      { provide: PLATFORM_ID, useValue: platform },
      provideHttpClient(withInterceptors([lastKnownInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  return {
    http: TestBed.inject(HttpClient),
    controller: TestBed.inject(HttpTestingController),
    health: TestBed.inject(ApiHealth),
  };
}

describe('lastKnownInterceptor (FR-014)', () => {
  beforeEach(() => resetLastKnown());
  afterEach(() => vi.useRealTimers());

  it('ressert la dernière réponse connue quand l’API échoue', async () => {
    const { http, controller } = setup('server');
    const first = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').flush({ title: 'Accroche' });
    await first;

    const second = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').error(new ProgressEvent('error'));
    expect(await second).toEqual({ title: 'Accroche' });
  });

  it('ne ressert pas l’ancienne version pour une réponse 4xx légitime', async () => {
    const { http, controller } = setup('server');
    const first = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').flush({ title: 'Accroche' });
    await first;

    const second = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller
      .expectOne('/api/public/hero?lang=fr')
      .flush({ title: 'Langue inconnue' }, { status: 400, statusText: 'Bad Request' });
    await expect(second).rejects.toBeTruthy();
  });

  it('ressert l’ancienne version pour une erreur 5xx', async () => {
    const { http, controller } = setup('server');
    const first = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').flush({ title: 'Accroche' });
    await first;

    const second = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller
      .expectOne('/api/public/hero?lang=fr')
      .flush('boom', { status: 503, statusText: 'Unavailable' });
    expect(await second).toEqual({ title: 'Accroche' });
  });

  it('propage l’échec et le note dans ApiHealth quand rien n’est en mémoire', async () => {
    const { http, controller, health } = setup('server');
    const result = firstValueFrom(http.get('/api/public/settings?lang=fr'));
    controller.expectOne('/api/public/settings?lang=fr').error(new ProgressEvent('error'));
    await expect(result).rejects.toBeTruthy();
    expect(health.unavailable()).toBe(false); // il faut aussi l'accroche
    const hero = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').error(new ProgressEvent('error'));
    await expect(hero).rejects.toBeTruthy();
    expect(health.unavailable()).toBe(true);
  });

  it('n’utilise plus une réponse de plus de 24 h', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { http, controller } = setup('server');
    const first = firstValueFrom(http.get('/api/public/team?lang=fr'));
    controller.expectOne('/api/public/team?lang=fr').flush([{ name: 'A' }]);
    await first;
    vi.setSystemTime(Date.now() + LAST_KNOWN_TTL_MS + 1000);
    const second = firstValueFrom(http.get('/api/public/team?lang=fr'));
    controller.expectOne('/api/public/team?lang=fr').error(new ProgressEvent('error'));
    await expect(second).rejects.toBeTruthy();
  });

  it('ne mémorise jamais un aperçu', async () => {
    const { http, controller } = setup('server');
    const first = firstValueFrom(http.get('/api/public/hero?lang=fr&preview=jeton'));
    controller.expectOne('/api/public/hero?lang=fr&preview=jeton').flush({ title: 'Brouillon' });
    await first;
    const second = firstValueFrom(http.get('/api/public/hero?lang=fr&preview=jeton'));
    controller
      .expectOne('/api/public/hero?lang=fr&preview=jeton')
      .error(new ProgressEvent('error'));
    await expect(second).rejects.toBeTruthy();
  });

  it('retient le dernier téléphone connu par langue pour la page de maintenance', async () => {
    const { http, controller } = setup('server');
    const first = firstValueFrom(http.get('/api/public/settings', { params: { lang: 'fr' } }));
    controller
      .expectOne((r) => r.url === '/api/public/settings')
      .flush({ settings: { main_phone: { value: '22334455' } } });
    await first;
    expect(knownWhatsApp('fr')).toBe('22334455');
    expect(knownWhatsApp('ar')).toBeNull();
  });

  it('borne la mémoire', async () => {
    const { http, controller } = setup('server');
    for (let i = 0; i < LAST_KNOWN_MAX + 5; i++) {
      const call = firstValueFrom(http.get(`/api/public/actions?n=${i}`));
      controller.expectOne(`/api/public/actions?n=${i}`).flush([]);
      await call;
    }
    const oldest = firstValueFrom(http.get('/api/public/actions?n=0'));
    controller.expectOne('/api/public/actions?n=0').error(new ProgressEvent('error'));
    await expect(oldest).rejects.toBeTruthy(); // la plus ancienne a été évincée
  });

  it('ne fait rien dans le navigateur', async () => {
    const { http, controller } = setup('browser');
    const first = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').flush({ title: 'A' });
    await first;
    const second = firstValueFrom(http.get('/api/public/hero?lang=fr'));
    controller.expectOne('/api/public/hero?lang=fr').error(new ProgressEvent('error'));
    await expect(second).rejects.toBeTruthy();
  });
});
