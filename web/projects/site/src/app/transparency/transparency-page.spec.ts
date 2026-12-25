import { RESPONSE_INIT } from '@angular/core';
import { SITE_URL } from '../shared/site-url';
import { configureTranslation, render } from '../testing/render';
import { TransparencyPage } from './transparency-page';
import { publicTransparency } from './transparency.testing';

describe('TransparencyPage (/:lang/transparence)', () => {
  const response: ResponseInit = { status: 200, headers: new Headers() };

  beforeEach(() =>
    configureTranslation([
      { provide: RESPONSE_INIT, useValue: response },
      { provide: SITE_URL, useValue: 'https://exemple.org' },
    ]),
  );

  it('affiche la synthèse avec un titre de page et des liens alternatifs vers les seules langues publiées', async () => {
    const { page } = await render(TransparencyPage, {
      lang: 'fr',
      transparency: publicTransparency({ languages: ['fr'] }),
    });
    expect(page.querySelector('main h1#transparency-title')).not.toBeNull();
    expect(document.title).toContain('Bilan financier 2025-2026');
    expect(document.head.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe(
      'https://exemple.org/fr/transparence',
    );
    expect(document.head.querySelector('link[hreflang="ar"]')).toBeNull();
    expect(response.status).toBe(200);
  });

  it('en arabe : exercice isolé dans le titre et les aperçus de lien (FR-007)', async () => {
    const data = publicTransparency();
    data.texts.intro = 'حصيلة السنة 2025-2026.';
    await render(TransparencyPage, { lang: 'ar', transparency: data }, 'ar');
    const year = '\u20662025-2026\u2069';
    expect(document.title).toContain(year);
    for (const tag of [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
    ]) {
      expect(document.head.querySelector(tag)!.getAttribute('content'), tag).toContain(year);
    }
  });

  it('aperçu : bandeau « Aperçu — non publié » et noindex', async () => {
    const { page } = await render(TransparencyPage, {
      lang: 'fr',
      transparency: publicTransparency({ preview: true, publishedOn: null }),
    });
    expect(page.querySelector('#banner-preview')!.textContent).toContain('Aperçu — non publié');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex',
    );
  });

  it('sans synthèse dans la langue : page introuvable en 404', async () => {
    const { page } = await render(TransparencyPage, { lang: 'ar', transparency: null });
    expect(page.querySelector('cjd-not-found')).not.toBeNull();
    expect(response.status).toBe(404);
  });

  it('le sélecteur garde la page si la synthèse existe dans l’autre langue, sinon accueil (US1-1, US1-5)', async () => {
    const both = await render(TransparencyPage, { lang: 'fr', transparency: publicTransparency() });
    expect(both.page.querySelector('cjd-language-switch a')!.getAttribute('href')).toBe(
      '/ar/transparence',
    );
    const single = await render(TransparencyPage, {
      lang: 'fr',
      transparency: publicTransparency({ languages: ['fr'] }),
    });
    expect(single.page.querySelector('cjd-language-switch a')!.getAttribute('href')).toBe('/ar');
  });
});
