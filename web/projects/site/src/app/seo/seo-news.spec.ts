import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { NewsPage } from '../news/news.models';
import { PublicSettings } from '../settings/settings.models';
import { SITE_URL } from '../shared/site-url';
import { SeoService } from './seo.service';

const SETTINGS: PublicSettings = { settings: { name: { value: 'Club des Jeunes de Dafort' } } };
const NEWS: NewsPage = {
  slug: 'rentree',
  displayDate: '2026-08-24',
  title: 'Les cours de vacances ont démarré',
  summary: 'Renforcer le niveau et préparer la rentrée.',
  cover: null,
  bodyHtml: '<p>Texte</p>',
  shareImage: { url: 'https://exemple.org/media/a-r1-1200.og.jpg', width: 1200, height: 630 },
  hasArabic: true,
  others: [],
};

function meta(key: string): string | null {
  return (
    TestBed.inject(DOCUMENT)
      .head.querySelector(`meta[property="${key}"], meta[name="${key}"]`)
      ?.getAttribute('content') ?? null
  );
}

describe('SeoService.applyNews (FR-005, US3)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SITE_URL, useValue: 'https://exemple.org' }],
    });
  });

  it('pose les balises Open Graph de l’actualité avec l’image 1200 × 630', () => {
    TestBed.inject(SeoService).applyNews('fr', NEWS, SETTINGS);
    expect(meta('og:type')).toBe('article');
    expect(meta('og:title')).toBe(NEWS.title);
    expect(meta('og:description')).toBe(NEWS.summary);
    expect(meta('og:image')).toBe(NEWS.shareImage!.url);
    expect(meta('og:image:width')).toBe('1200');
    expect(meta('og:image:height')).toBe('630');
    expect(meta('og:url')).toBe('https://exemple.org/fr/actualites/rentree');
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(TestBed.inject(DOCUMENT).title).toBe(
      'Les cours de vacances ont démarré — Club des Jeunes de Dafort',
    );
  });

  it('sans couverture, aucune image n’est inventée', () => {
    TestBed.inject(SeoService).applyNews('fr', { ...NEWS, shareImage: null }, SETTINGS);
    expect(meta('og:image')).toBeNull();
    expect(meta('og:image:width')).toBeNull();
    expect(meta('twitter:card')).toBe('summary');
  });

  it('sans version arabe, pas d’alternative arabe', () => {
    TestBed.inject(SeoService).applyNews('fr', { ...NEWS, hasArabic: false }, SETTINGS);
    const alternates = [
      ...TestBed.inject(DOCUMENT).head.querySelectorAll('link[rel="alternate"]'),
    ].map((l) => l.getAttribute('hreflang'));
    expect(alternates).toEqual(['fr', 'x-default']);
    expect(meta('og:locale:alternate')).toBeNull();
  });
});
