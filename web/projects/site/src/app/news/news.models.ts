import { PublicImage } from 'ui';

/** Carte d'une actualité (specs/010-actualites/contracts/news-api.yaml). `cover` est `null` sans image. */
export interface NewsCard {
  slug: string;
  displayDate: string;
  title: string;
  summary: string | null;
  cover: PublicImage | null;
}

/** Image de partage Open Graph (1200 × 630), adresse absolue. */
export interface ShareImage {
  url: string;
  width: number;
  height: number;
}

/** Page d'une actualité. `bodyHtml` est déjà nettoyé par l'API (balises p, strong, em, ul, ol, li, a, br). */
export interface NewsPage extends NewsCard {
  bodyHtml: string;
  shareImage: ShareImage | null;
  hasArabic: boolean;
  others: NewsCard[];
}

export const FIELDS_NEWS_PAGE = [
  'slug',
  'displayDate',
  'title',
  'summary',
  'cover',
  'bodyHtml',
  'shareImage',
  'hasArabic',
  'others',
] as const;
