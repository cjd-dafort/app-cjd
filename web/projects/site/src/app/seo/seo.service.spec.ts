import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { DISPLAY_EMPTY, HeroDisplay } from '../hero/hero.models';
import { PublicSettings } from '../settings/settings.models';
import { SITE_URL } from '../shared/site-url';
import { SeoService } from './seo.service';

const SETTINGS: PublicSettings = {
  settings: {
    name: { value: 'Club des Jeunes de Dafort' },
    facebook: { value: 'https://facebook.com/club' },
  },
};
const HERO: HeroDisplay = {
  ...DISPLAY_EMPTY,
  title: 'Aidons chaque élève à réussir.',
  intro: 'Des étudiants bénévoles donnent des cours de soutien.',
  photo: {
    src: '/media/p-960.jpg',
    srcsetWebp: '',
    srcsetJpeg: '',
    width: 960,
    height: 640,
    alt: 'x',
    missingAlt: false,
  },
};

function head(): Document {
  return TestBed.inject(DOCUMENT);
}
function meta(key: string): string | null {
  return (
    head()
      .head.querySelector(`meta[property="${key}"], meta[name="${key}"]`)
      ?.getAttribute('content') ?? null
  );
}

describe('SeoService', () => {
  beforeEach(() => {
    // Le <head> de jsdom est partagé entre les tests : on repart d'une page sans description statique.
    document.head.querySelectorAll('meta[name="description"]').forEach((tag) => tag.remove());
    TestBed.configureTestingModule({
      providers: [{ provide: SITE_URL, useValue: 'https://exemple.org' }],
    });
  });

  it('pose titre, description, Open Graph et Twitter dans la langue, avec l’image de l’accroche', () => {
    TestBed.inject(SeoService).apply('fr', HERO, SETTINGS);
    expect(head().title).toBe('Club des Jeunes de Dafort — Aidons chaque élève à réussir.');
    expect(meta('description')).toBe(HERO.intro);
    expect(meta('og:title')).toBe(head().title);
    expect(meta('og:image')).toBe('https://exemple.org/media/p-960.jpg');
    expect(meta('og:url')).toBe('https://exemple.org/fr');
    expect(meta('og:locale')).toBe('fr_FR');
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it('pose canonique, hreflang réciproques et x-default', () => {
    TestBed.inject(SeoService).apply('ar', HERO, SETTINGS);
    const links = [...head().head.querySelectorAll('link[data-seo]')].map((l) => [
      l.getAttribute('rel'),
      l.getAttribute('hreflang'),
      l.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['canonical', null, 'https://exemple.org/ar'],
      ['alternate', 'fr', 'https://exemple.org/fr'],
      ['alternate', 'ar', 'https://exemple.org/ar'],
      ['alternate', 'x-default', 'https://exemple.org/fr'],
    ]);
    expect(meta('og:locale')).toBe('ar_AR');
  });

  it('n’invente ni image ni description sans accroche publiée', () => {
    TestBed.inject(SeoService).apply('fr', DISPLAY_EMPTY, SETTINGS);
    expect(head().title).toBe('Club des Jeunes de Dafort');
    expect(meta('og:image')).toBeNull();
    expect(meta('description')).toBeNull(); // la description statique d'index.html n'est pas dans ce test
    expect(meta('twitter:card')).toBe('summary');
  });

  it('remplace les balises à chaque appel (pas de doublon) et pose le JSON-LD NGO', () => {
    const seo = TestBed.inject(SeoService);
    seo.apply('fr', HERO, SETTINGS);
    seo.apply('fr', HERO, SETTINGS);
    expect(head().head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    const scripts = head().head.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts.length).toBe(1);
    expect(JSON.parse(scripts[0].textContent!)['@type']).toBe('NGO');
  });
});
