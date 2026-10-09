/** Types alignés sur specs/004-page-accueil/contracts/accroche-api.yaml. */
export interface TexteBilingue {
  fr: string | null;
  ar: string | null;
}

export type StatutAccroche = 'BROUILLON' | 'PUBLIE' | 'PUBLIE_MODIFIE';

/** Champs de texte de l'accroche, dans l'ordre de l'écran. */
export type ChampAccroche = 'titre' | 'motValeur' | 'intro' | 'bouton1' | 'bouton2';
export const CHAMPS_ACCROCHE: readonly ChampAccroche[] = [
  'titre',
  'motValeur',
  'intro',
  'bouton1',
  'bouton2',
];

/** Limites en points de code (data-model.md, R-07). */
export const LIMITES: Record<ChampAccroche, number> = {
  titre: 90,
  motValeur: 90,
  intro: 220,
  bouton1: 24,
  bouton2: 24,
};

export type LangueAccroche = 'fr' | 'ar';

/** Contenu d'une version de l'accroche : textes bilingues et photo. */
export interface ContenuAccroche {
  titre: TexteBilingue;
  motValeur: TexteBilingue;
  intro: TexteBilingue;
  bouton1: TexteBilingue;
  bouton2: TexteBilingue;
  photoId: string | null;
}

/** Corps de l'enregistrement : le contenu et la version lue au chargement de l'écran. */
export interface SaisieAccroche extends ContenuAccroche {
  version: number;
}

export interface CompletudeAr {
  remplis: number;
  total: number;
}

export interface AccrocheAdmin {
  version: number;
  statut: StatutAccroche;
  /** Version de travail effective (brouillon, sinon version publiée). */
  travail: ContenuAccroche;
  photoPublieeId: string | null;
  modifiePar: string | null;
  modifieLe: string | null;
  publiePar: string | null;
  publieLe: string | null;
  champsArVides: ChampAccroche[];
  completudeAr: CompletudeAr;
}

export interface Avertissement {
  champ: string;
  message: string;
}

export interface ResultatPublication {
  accroche: AccrocheAdmin;
  avertissements: Avertissement[];
}

export interface LienApercu {
  url: string;
  expireLe: string;
}

/** Propriétés de premier niveau de chaque interface, pour les tests de contrat (`accroche-api.yaml`). */
export const CHAMPS_SAISIE = [
  'version',
  'titre',
  'motValeur',
  'intro',
  'bouton1',
  'bouton2',
  'photoId',
] as const;
export const CHAMPS_ACCROCHE_ADMIN = [
  'version',
  'statut',
  'travail',
  'photoPublieeId',
  'modifiePar',
  'modifieLe',
  'publiePar',
  'publieLe',
  'champsArVides',
  'completudeAr',
] as const;
export const CHAMPS_RESULTAT_PUBLICATION = ['accroche', 'avertissements'] as const;
export const CHAMPS_LIEN_APERCU = ['url', 'expireLe'] as const;
