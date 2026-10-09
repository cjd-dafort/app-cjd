/** Types alignés sur specs/004-page-accueil/contracts/accroche-api.yaml. */
export interface BilingualText {
  fr: string | null;
  ar: string | null;
}

export type StatusHero = 'DRAFT' | 'PUBLISHED' | 'PUBLISHED_MODIFIED';

/** Champs de texte de l'accroche, dans l'ordre de l'écran. */
export type FieldHero = 'title' | 'highlightedWord' | 'intro' | 'button1' | 'button2';
export const FIELDS_HERO: readonly FieldHero[] = [
  'title',
  'highlightedWord',
  'intro',
  'button1',
  'button2',
];

/** Limites en points de code (data-model.md, R-07). */
export const LIMITS: Record<FieldHero, number> = {
  title: 90,
  highlightedWord: 90,
  intro: 220,
  button1: 24,
  button2: 24,
};

export type LanguageHero = 'fr' | 'ar';

/** Contenu d'une version de l'accroche : textes bilingues et photo. */
export interface HeroContent {
  title: BilingualText;
  highlightedWord: BilingualText;
  intro: BilingualText;
  button1: BilingualText;
  button2: BilingualText;
  photoId: string | null;
}

/** Corps de l'enregistrement : le contenu et la version lue au chargement de l'écran. */
export interface HeroInput extends HeroContent {
  version: number;
}

export interface CompletenessAr {
  filled: number;
  total: number;
}

export interface HeroAdmin {
  version: number;
  status: StatusHero;
  /** Version de travail effective (brouillon, sinon version publiée). */
  working: HeroContent;
  publishedPhotoId: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  emptyArFields: FieldHero[];
  arCompleteness: CompletenessAr;
}

export interface Warning {
  field: string;
  message: string;
}

export interface PublicationResult {
  hero: HeroAdmin;
  warnings: Warning[];
}

export interface PreviewLink {
  url: string;
  expiresAt: string;
}

/** Propriétés de premier niveau de chaque interface, pour les tests de contrat (`accroche-api.yaml`). */
export const FIELDS_INPUT = [
  'version',
  'title',
  'highlightedWord',
  'intro',
  'button1',
  'button2',
  'photoId',
] as const;
export const FIELDS_HERO_ADMIN = [
  'version',
  'status',
  'working',
  'publishedPhotoId',
  'updatedBy',
  'updatedAt',
  'publishedBy',
  'publishedAt',
  'emptyArFields',
  'arCompleteness',
] as const;
export const FIELDS_RESULT_PUBLICATION = ['hero', 'warnings'] as const;
export const FIELDS_LINK_PREVIEW = ['url', 'expiresAt'] as const;
