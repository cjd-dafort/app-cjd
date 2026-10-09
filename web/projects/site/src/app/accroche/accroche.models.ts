import { ImagePublique } from 'ui';

/**
 * Accroche à afficher, dans la langue demandée (specs/004-page-accueil/contracts/accroche-api.yaml). Un texte vide est
 * `null` : le site affiche alors un repère, jamais le texte de l'autre langue (constitution V, FR-012).
 */
export interface AffichageAccroche {
  titre: string | null;
  motValeur: string | null;
  intro: string | null;
  bouton1: string | null;
  bouton2: string | null;
  photo: ImagePublique | null;
  /** Vrai uniquement pour la version de travail servie avec un jeton d'aperçu valide. */
  apercu: boolean;
}

/** Accroche sans aucune donnée : tout s'affiche en repères (API injoignable, première mise en ligne). */
export const AFFICHAGE_VIDE: AffichageAccroche = {
  titre: null,
  motValeur: null,
  intro: null,
  bouton1: null,
  bouton2: null,
  photo: null,
  apercu: false,
};

/** Propriétés de premier niveau, pour le test de contrat. */
export const CHAMPS_AFFICHAGE_ACCROCHE = [
  'titre',
  'motValeur',
  'intro',
  'bouton1',
  'bouton2',
  'photo',
  'apercu',
] as const;
