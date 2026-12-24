import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../language';
import { SETTINGS_EMPTY } from '../../settings/settings.models';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { NotFound } from './not-found';
import { urlLanguage } from './not-found.resolver';

describe('NotFound (page introuvable, SPEC 010.1)', () => {
  let response: ResponseInit;

  beforeEach(() => {
    response = { status: 200 };
    configureTranslation([{ provide: RESPONSE_INIT, useValue: response }]);
  });

  async function open(language: 'fr' | 'ar', inputs: Record<string, unknown> = {}) {
    TestBed.inject(LanguageService).apply(language);
    return (await render(NotFound, inputs, language)).page;
  }

  const links = (page: HTMLElement) =>
    Array.from(page.querySelectorAll('main a'), (a) => [
      a.textContent!.trim(),
      a.getAttribute('href'),
    ]);

  it('en français : titre, explication, une ligne en arabe et deux boutons (US1.1, US1.4)', async () => {
    const page = await open('fr');
    expect(page.querySelector('h1')!.textContent).toContain('Cette page n’existe plus');
    expect(page.querySelector('main')!.textContent).toContain('404');
    const other = page.querySelector('main p[lang="ar"]')!;
    expect(other.getAttribute('dir')).toBe('rtl');
    expect(other.textContent).toContain('هذه الصفحة لم تعد موجودة');
    expect(links(page)).toEqual([
      ['Voir les actualités', '/fr#news'],
      ['Page d’accueil', '/fr'],
    ]);
  });

  it('en arabe : la page en arabe, une ligne en français, des boutons vers les pages arabes (US1.2)', async () => {
    const page = await open('ar');
    expect(page.querySelector('h1')!.textContent).toContain('هذه الصفحة لم تعد موجودة');
    const other = page.querySelector('main p[lang="fr"]')!;
    expect(other.getAttribute('dir')).toBe('ltr');
    expect(other.textContent).toContain('Cette page n’existe plus');
    expect(links(page).map(([, href]) => href)).toEqual(['/ar#news', '/ar']);
  });

  it('répond 404 et demande à ne pas être indexée (US1.3)', async () => {
    await open('fr');
    expect(response.status).toBe(404);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex',
    );
    expect(document.title).toBe('Cette page n’existe plus — C.J.D.');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('en-tête réduit : lien d’accueil, logo des paramètres ou nom seul (FR-004)', async () => {
    const without = await open('fr');
    expect(without.querySelector('header img')).toBeNull();
    expect(without.querySelector('header a')!.getAttribute('href')).toBe('/fr');
    const { page } = await render(NotFound, {
      settings: {
        ...SETTINGS_EMPTY,
        settings: { logo: { value: '/media/logo.webp' } },
      },
    });
    expect(page.querySelector('header img')!.getAttribute('src')).toBe('/media/logo.webp');
  });

  it('accessibilité, en français et en arabe (SC-003)', async () => {
    await verifyAccessibility(await open('fr'));
    await verifyAccessibility(await open('ar'));
  });

  it('langue de l’URL : arabe sous /ar, sinon français (FR-001)', () => {
    const segment = (path: string) => ({ path }) as never;
    expect(urlLanguage([segment('ar'), segment('nulle-part')])).toBe('ar');
    expect(urlLanguage([segment('fr')])).toBe('fr');
    expect(urlLanguage([segment('de')])).toBe('fr');
    expect(urlLanguage([])).toBe('fr');
  });
});
