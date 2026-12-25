import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RESPONSE_INIT } from '@angular/core';
import { provideRouter } from '@angular/router';
import { NewsPage as NewsPageData } from '../../news/news.models';
import { SITE_URL } from '../../shared/site-url';
import { verifyAccessibility } from '../../testing/axe';
import { configureTranslation, render } from '../../testing/render';
import { NewsPage } from './news-page';

function news(partial: Partial<NewsPageData> = {}): NewsPageData {
  return {
    slug: 'rentree',
    displayDate: '2026-08-24',
    title: 'الدخول المدرسي',
    summary: 'تقوية المستوى.',
    cover: null,
    bodyHtml: '<p>نص الخبر.</p>',
    shareImage: null,
    hasArabic: true,
    others: [
      { slug: 'bac', displayDate: '2026-07-05', title: 'بعد الباك', summary: null, cover: null },
    ],
    ...partial,
  };
}

describe('NewsPage (/:lang/actualites/:slug)', () => {
  beforeEach(() =>
    configureTranslation([
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: RESPONSE_INIT, useValue: { status: 200, headers: new Headers() } },
      { provide: SITE_URL, useValue: 'https://exemple.org' },
    ]),
  );

  const switchHref = (page: HTMLElement) =>
    page.querySelector('cjd-language-switch a')!.getAttribute('href');
  const alternate = (language: string) =>
    document.head.querySelector(`link[hreflang="${language}"]`)?.getAttribute('href') ?? null;

  it('le sélecteur garde l’actualité quand elle existe en arabe (US1-1, FR-003)', async () => {
    const { page } = await render(NewsPage, { lang: 'fr', news: news({ title: 'La rentrée' }) });
    expect(switchHref(page)).toBe('/ar/actualites/rentree');
    expect(alternate('ar')).toBe('https://exemple.org/ar/actualites/rentree');
  });

  it('sans version arabe : le sélecteur mène à l’accueil arabe, sans lien alternatif (US1-5)', async () => {
    const { page } = await render(NewsPage, {
      lang: 'fr',
      news: news({ title: 'La rentrée', hasArabic: false }),
    });
    expect(switchHref(page)).toBe('/ar');
    expect(alternate('ar')).toBeNull();
  });

  it('en arabe : partage, fil d’Ariane, date et liens internes en arabe (US2-2, FR-005)', async () => {
    const { page } = await render(NewsPage, { lang: 'ar', news: news() }, 'ar');
    const content = page.querySelector('main')!;
    const text = content.textContent!;
    for (const label of [
      'الرئيسية',
      'الأخبار',
      'أغسطس',
      'واتساب',
      'فيسبوك',
      'ادعمونا',
      'أخبار أخرى',
    ]) {
      expect(text).toContain(label);
    }
    expect(text).not.toMatch(/WhatsApp|Facebook/);
    const internal = [...content.querySelectorAll('a[href^="/"]')].map((a) =>
      a.getAttribute('href')!,
    );
    expect(internal.length).toBeGreaterThan(0);
    expect(internal.filter((href) => !/^\/ar(\/|#|$)/.test(href))).toEqual([]);
    expect(switchHref(page)).toBe('/fr/actualites/rentree');
    await verifyAccessibility(page);
  });
});
