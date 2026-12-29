import { PublicImage } from 'ui';

/**
 * Actions à afficher, groupées par année scolaire (specs/006-actions/contracts/actions-api.yaml). Les champs vides dans
 * la langue demandée sont `null` ; en arabe, une action sans titre ou description arabe est absente (SPEC 006.3).
 */
export interface ActionsDisplay {
  years: ActionYear[];
  /** Vrai uniquement quand une action est montrée dans sa version de travail (jeton d'aperçu valide). */
  preview: boolean;
}

export interface ActionYear {
  schoolYear: number;
  label: string;
  actions: ActionCard[];
}

export interface ActionCard {
  id: string;
  date: string;
  place: string | null;
  title: string;
  description: string | null;
  shortNote: string | null;
  featured: boolean;
  photo: PublicImage | null;
  results: ActionResultDisplay[];
}

export interface ActionResultDisplay {
  /** Valeur affichée telle quelle : « 11 / 34 », « 57 ». */
  value: string;
  label: string;
}

/** Aucune action (API injoignable, rien de publié) : la section affiche un repère. */
export const ACTIONS_EMPTY: ActionsDisplay = { years: [], preview: false };

export const FIELDS_DISPLAY_ACTIONS = ['years', 'preview'] as const;
