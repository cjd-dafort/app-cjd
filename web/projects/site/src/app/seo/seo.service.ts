import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { HeroDisplay } from '../hero/hero.models';
import { NewsPage } from '../news/news.models';
import { PublicTransparency } from '../transparency/transparency.models';
import { Language, LANGUAGES, otherLanguage } from '../language';
import { PublicSettings, valueOf } from '../settings/settings.models';
import { isolateYears } from '../shared/isolate-years';
import { SITE_URL } from '../shared/site-url';
import { absolute, organizationJsonLd, serializeJsonLd } from './json-ld';

const OG_LOCALE: Record<Language, string> = { fr: 'fr_FR', ar: 'ar_AR' };

/**
 * Titre, description, partage (Open Graph, Twitter), URL canonique, `hreflang` et données structurées `NGO`
 * (SPEC 008, FR-001, FR-005). Le titre est le nom de l'association suivi du titre de l'accroche ; la description est le
 * texte d'introduction ; l'image est la photo de l'accroche. Sans accroche publiée, seul le nom est utilisé : ni image ni
 * description inventées (Clarifications). Les balises sont posées dans le HTML du serveur, dans la langue de la page.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly siteUrl = inject(SITE_URL);

  apply(language: Language, hero: HeroDisplay, settings: PublicSettings): void {
    const name = valueOf(settings, 'name');
    const heroTitle = hero.title;
    const title = [name, heroTitle].filter((part): part is string => !!part).join(' — ');
    const description = hero.intro;
    const image = hero.photo ? absolute(hero.photo.src, this.siteUrl) : null;
    const canonical = `${this.siteUrl}/${language}`;

    if (title) {
      this.title.setTitle(title);
    }
    this.document.documentElement.lang = language;

    // Sans accroche publiée, la description statique de `index.html` reste en place (jamais de balise absente).
    if (description) {
      this.set('name', 'description', description);
    }
    this.set('property', 'og:type', 'website');
    this.set('property', 'og:title', title || null);
    this.set('property', 'og:description', description);
    this.set('property', 'og:url', canonical);
    this.set('property', 'og:image', image);
    this.set('property', 'og:locale', OG_LOCALE[language]);
    this.set('property', 'og:locale:alternate', OG_LOCALE[otherLanguage(language)]);
    this.set('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    this.set('name', 'twitter:title', title || null);
    this.set('name', 'twitter:description', description);
    this.set('name', 'twitter:image', image);

    this.links(language);
    this.jsonLd(organizationJsonLd(settings, language, this.siteUrl));
  }

  /**
   * Page d'une actualité (SPEC 010, FR-005, US3) : `og:type=article`, titre et résumé de l'actualité, image de partage
   * 1200 × 630 avec ses dimensions. Sans couverture, aucune image (jamais une image inventée). Les valeurs sont celles de
   * l'aperçu de partage du backoffice.
   */
  applyNews(language: Language, news: NewsPage, settings: PublicSettings): void {
    const name = valueOf(settings, 'name');
    const title = [news.title, name].filter((part): part is string => !!part).join(' — ');
    const path = `/actualites/${news.slug}`;
    const canonical = `${this.siteUrl}/${language}${path}`;
    const image = news.shareImage ? absolute(news.shareImage.url, this.siteUrl) : null;

    this.title.setTitle(title);
    this.document.documentElement.lang = language;
    this.set('name', 'description', news.summary);
    this.set('property', 'og:type', 'article');
    this.set('property', 'og:title', news.title);
    this.set('property', 'og:description', news.summary);
    this.set('property', 'og:url', canonical);
    this.set('property', 'og:image', image);
    this.set('property', 'og:image:width', news.shareImage ? String(news.shareImage.width) : null);
    this.set(
      'property',
      'og:image:height',
      news.shareImage ? String(news.shareImage.height) : null,
    );
    this.set('property', 'og:site_name', name);
    this.set('property', 'og:locale', OG_LOCALE[language]);
    this.set(
      'property',
      'og:locale:alternate',
      news.hasArabic ? OG_LOCALE[otherLanguage(language)] : null,
    );
    this.set('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    this.set('name', 'twitter:title', news.title);
    this.set('name', 'twitter:description', news.summary);
    this.set('name', 'twitter:image', image);

    this.clear('link[data-seo]');
    this.link('canonical', canonical);
    const languages = news.hasArabic ? LANGUAGES : (['fr'] as const);
    for (const alternative of languages) {
      this.link('alternate', `${this.siteUrl}/${alternative}${path}`, alternative);
    }
    this.link('alternate', `${this.siteUrl}/fr${path}`, 'x-default');
    this.jsonLd(null);
  }

  /**
   * Page privée, jamais indexée (vérification d'une carte, SPEC 021) : titre et langue seuls, `noindex`, ni aperçu de
   * partage ni lien canonique (l'adresse porte un code personnel).
   */
  applyPrivate(language: Language, title: string): void {
    this.title.setTitle(title);
    this.document.documentElement.lang = language;
    this.set('name', 'robots', 'noindex');
    this.set('name', 'description', null);
    for (const property of [
      'og:type',
      'og:title',
      'og:description',
      'og:url',
      'og:image',
      'og:image:width',
      'og:image:height',
      'og:site_name',
      'og:locale',
      'og:locale:alternate',
    ]) {
      this.set('property', property, null);
    }
    for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
      this.set('name', name, null);
    }
    this.clear('link[data-seo]');
    this.jsonLd(null);
  }

  /**
   * Page « Transparence » (SPEC 015) : titre « Bilan financier 2025-2026 — nom », introduction en description, liens
   * alternatifs seulement vers les langues publiées.
   */
  applyTransparency(
    language: Language,
    data: PublicTransparency,
    settings: PublicSettings,
    heading: string,
  ): void {
    const name = valueOf(settings, 'name');
    // L'exercice « AAAA-AAAA » ne s'inverse pas dans l'onglet ni dans l'aperçu d'un lien arabe (SPEC 008.1, FR-007).
    const isolated = isolateYears(heading, language);
    const intro = isolateYears(data.texts.intro, language);
    const title = [isolated, name].filter((part): part is string => !!part).join(' — ');
    const path = '/transparence';
    const canonical = `${this.siteUrl}/${language}${path}`;
    this.title.setTitle(title);
    this.document.documentElement.lang = language;
    this.set('name', 'description', intro);
    this.set('property', 'og:type', 'website');
    this.set('property', 'og:title', isolated);
    this.set('property', 'og:description', intro);
    this.set('property', 'og:url', canonical);
    this.set('property', 'og:image', null);
    this.set('property', 'og:image:width', null);
    this.set('property', 'og:image:height', null);
    this.set('property', 'og:site_name', name);
    this.set('property', 'og:locale', OG_LOCALE[language]);
    const other = otherLanguage(language);
    this.set(
      'property',
      'og:locale:alternate',
      data.languages.includes(other) ? OG_LOCALE[other] : null,
    );
    this.set('name', 'twitter:card', 'summary');
    this.set('name', 'twitter:title', isolated);
    this.set('name', 'twitter:description', intro);
    this.set('name', 'twitter:image', null);

    this.clear('link[data-seo]');
    this.link('canonical', canonical);
    for (const alternative of data.languages) {
      this.link('alternate', `${this.siteUrl}/${alternative}${path}`, alternative);
    }
    if (data.languages.includes('fr')) {
      this.link('alternate', `${this.siteUrl}/fr${path}`, 'x-default');
    }
    this.jsonLd(null);
  }

  /** Pose ou retire une balise `<meta>` ; une valeur absente retire la balise (jamais de valeur inventée). */
  private set(attribute: 'name' | 'property', key: string, content: string | null): void {
    const selector = `${attribute}="${key}"`;
    if (content) {
      this.meta.updateTag({ [attribute]: key, content }, selector);
    } else {
      this.meta.removeTag(selector);
    }
  }

  /** Canonique, alternatives réciproques `fr` et `ar`, et `x-default` vers le français. */
  private links(language: Language): void {
    this.clear('link[data-seo]');
    this.link('canonical', `${this.siteUrl}/${language}`);
    for (const alternative of LANGUAGES) {
      this.link('alternate', `${this.siteUrl}/${alternative}`, alternative);
    }
    this.link('alternate', `${this.siteUrl}/fr`, 'x-default');
  }

  private link(rel: string, href: string, hreflang?: string): void {
    const element = this.document.createElement('link');
    element.setAttribute('rel', rel);
    element.setAttribute('href', href);
    if (hreflang) {
      element.setAttribute('hreflang', hreflang);
    }
    element.setAttribute('data-seo', '');
    this.document.head.appendChild(element);
  }

  private jsonLd(data: Record<string, unknown> | null): void {
    this.clear('script[data-seo]');
    if (!data) {
      return;
    }
    const script = this.document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-seo', '');
    script.textContent = serializeJsonLd(data);
    this.document.head.appendChild(script);
  }

  private clear(selector: string): void {
    this.document.head.querySelectorAll(selector).forEach((element) => element.remove());
  }
}
