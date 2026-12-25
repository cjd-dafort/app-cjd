import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { DISPLAY_EMPTY } from '../../hero/hero.models';
import { ApiHealth } from '../../shared/api-health';
import { SITE_URL } from '../../shared/site-url';
import { configureTranslation, render } from '../../testing/render';
import { Home } from './home';
import { publicTransparency } from '../../transparency/transparency.testing';

describe('Home (assemblage et maintenance)', () => {
  const response: ResponseInit = { status: 200, headers: new Headers() };

  beforeEach(() =>
    configureTranslation([
      { provide: RESPONSE_INIT, useValue: response },
      { provide: SITE_URL, useValue: 'https://exemple.org' },
    ]),
  );

  it('assemble les sections dans l’ordre de FR-002, le pied de page hors de <main>', async () => {
    const { page } = await render(Home, { lang: 'fr', hero: DISPLAY_EMPTY });
    const ids = ['findings', 'actions', 'about', 'team', 'donation', 'partners', 'contact'];
    const positions = ids.map((id) => {
      const element = page.querySelector(`#${id}`);
      expect(element, `#${id}`).not.toBeNull();
      return Array.from(page.querySelectorAll('*')).indexOf(element!);
    });
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(page.querySelectorAll('main').length).toBe(1);
    expect(page.querySelector('main footer[class*="bg-gold"]')).toBeNull();
    expect(page.querySelector('cjd-site-footer')).not.toBeNull();
    expect(page.querySelector('cjd-maintenance')).toBeNull();
    expect(response.status).toBe(200);
  });

  it('met le lien d’évitement avant tout autre élément focalisable, bannière d’aperçu comprise', async () => {
    const { page } = await render(Home, { lang: 'fr', hero: { ...DISPLAY_EMPTY, preview: true } });
    const focusable = page.querySelector('a, button')!;
    expect(focusable.getAttribute('href')).toBe('#main');
    expect(page.querySelector('#banner-preview')).not.toBeNull();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex',
    );
  });

  it('affiche la page de maintenance en 503 quand ni l’accroche ni les paramètres n’ont pu être lus (FR-014)', async () => {
    const health = TestBed.inject(ApiHealth);
    health.markFailed('/api/public/settings');
    health.markFailed('/api/public/hero');
    // La page affiche les deux langues : attendre aussi le dictionnaire arabe, sinon le titre n'est pas encore rendu.
    await firstValueFrom(TestBed.inject(TranslocoService).load('ar'));

    const { page } = await render(Home, { lang: 'fr', hero: DISPLAY_EMPTY });

    // Le dictionnaire peut arriver après le premier rendu.
    await vi.waitFor(() =>
      expect(page.querySelector('cjd-maintenance h1')?.textContent).toContain(
        'Le site revient dans quelques minutes',
      ),
    );
    expect(page.querySelector('cjd-site-header')).toBeNull();
    expect(response.status).toBe(503);
    expect(new Headers(response.headers).get('Cache-Control')).toBe('no-store');
  });

  it('une seule lecture en échec ne déclenche pas la maintenance', async () => {
    TestBed.inject(ApiHealth).markFailed('/api/public/hero');
    const { page } = await render(Home, { lang: 'fr', hero: DISPLAY_EMPTY });
    expect(page.querySelector('cjd-maintenance')).toBeNull();
  });

  it('sans synthèse : ni section « Transparence » ni lien ; avec : entre « Nous soutenir » et les partenaires', async () => {
    const without = (await render(Home, { lang: 'fr', hero: DISPLAY_EMPTY })).page;
    expect(without.querySelector('#transparency')).toBeNull();
    expect(without.querySelector('a[href="#transparency"]')).toBeNull();

    const { page } = await render(Home, {
      lang: 'fr',
      hero: DISPLAY_EMPTY,
      transparency: publicTransparency(),
    });
    const order = ['donation', 'transparency', 'partners'].map((id) =>
      Array.from(page.querySelectorAll('*')).indexOf(page.querySelector(`#${id}`)!),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect(page.querySelector('a[href="#transparency"]')).not.toBeNull();
  });
});
