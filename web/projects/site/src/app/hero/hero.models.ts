import { PublicImage } from 'ui';

/**
 * Accroche à afficher, dans la langue demandée (specs/004-page-accueil/contracts/accroche-api.yaml). Un texte vide est
 * `null` : le site affiche alors un repère, jamais le texte de l'autre langue (constitution V, FR-012).
 */
export interface HeroDisplay {
  title: string | null;
  highlightedWord: string | null;
  intro: string | null;
  button1: string | null;
  button2: string | null;
  photo: PublicImage | null;
  /** Vrai uniquement pour la version de travail servie avec un jeton d'aperçu valide. */
  preview: boolean;
}

/** Accroche sans aucune donnée : tout s'affiche en repères (API injoignable, première mise en ligne). */
export const DISPLAY_EMPTY: HeroDisplay = {
  title: null,
  highlightedWord: null,
  intro: null,
  button1: null,
  button2: null,
  photo: null,
  preview: false,
};

/** Propriétés de premier niveau, pour le test de contrat. */
export const FIELDS_DISPLAY_HERO = [
  'title',
  'highlightedWord',
  'intro',
  'button1',
  'button2',
  'photo',
  'preview',
] as const;
