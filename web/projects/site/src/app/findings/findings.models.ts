/**
 * Constat à afficher, dans la langue demandée (specs/005-constat-resultats/contracts/findings-api.yaml). Titre et texte
 * vides sont `null` : le site affiche un repère (constitution V). Les éléments sans libellé dans cette langue sont déjà
 * omis par l'API (FR-014).
 */
export interface FindingsDisplay {
  title: string | null;
  explanation: string | null;
  keyFigures: KeyFigureDisplay[];
  examResults: ExamResultDisplay[];
  /** Vrai uniquement pour la version de travail servie avec un jeton d'aperçu valide. */
  preview: boolean;
}

export interface KeyFigureDisplay {
  value: string;
  label: string;
}

export interface ExamResultDisplay {
  admitted: number;
  total: number;
  label: string;
  /** Nombre d'admis pas encore officiel : affiché entre crochets, sans animation (FR-007). */
  toConfirm: boolean;
}

/** Constat sans donnée : repères et blocs masqués (API injoignable, première mise en ligne). */
export const FINDINGS_EMPTY: FindingsDisplay = {
  title: null,
  explanation: null,
  keyFigures: [],
  examResults: [],
  preview: false,
};

/** Propriétés de premier niveau, pour le test de contrat. */
export const FIELDS_DISPLAY_FINDINGS = [
  'title',
  'explanation',
  'keyFigures',
  'examResults',
  'preview',
] as const;
