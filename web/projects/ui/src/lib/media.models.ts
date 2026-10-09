/** Types alignés sur specs/003-gestion-medias/contracts/medias-api.yaml. */
export type Emplacement =
  'ACCROCHE' | 'ACTION' | 'ACTUALITE' | 'PORTRAIT' | 'LOGO_CLUB' | 'LOGO_PARTENAIRE';

/** Zone visible, en pixels de l'original redressé. */
export interface Recadrage {
  x: number;
  y: number;
  l: number;
  h: number;
}

export interface Variante {
  largeur: number;
  hauteur: number;
  format: 'webp' | 'jpg' | 'svg';
  url: string;
  poids: number;
}

export interface Media {
  id: string;
  nomOrigine: string;
  typeMime: string;
  emplacement: Emplacement;
  ratio: '3:2' | '1:1';
  largeur: number;
  hauteur: number;
  poids: number;
  recadrage: Recadrage | null;
  revision: number;
  variantes: Variante[];
  apercu: string;
  /** Photo entière (route authentifiée) pour l'écran de recadrage ; absente pour un SVG. */
  apercuComplet: string | null;
  altFr: string | null;
  altAr: string | null;
  descriptionFrManquante: boolean;
  descriptionArManquante: boolean;
  televersePar: string;
  televerseLe: string;
  version: number;
}

/** Les champs absents ne sont pas modifiés ; `recadrage: null` rétablit le recadrage centré. */
export interface ModificationMedia {
  version: number;
  recadrage?: Recadrage | null;
  altFr?: string | null;
  altAr?: string | null;
}

export interface UsageMedia {
  type: string;
  contenuId: string;
  libelle: string;
}

/** Évolution d'un envoi : progression en pourcents, puis le média créé. */
export type EvenementEnvoi =
  { type: 'progression'; pourcent: number } | { type: 'termine'; media: Media };

/** Poids maximal d'un fichier envoyé (FR-001). */
export const POIDS_MAX_OCTETS = 15 * 1024 * 1024;

/** Erreur de l'API (RFC 9457) telle que la lit l'interface. */
export interface ProblemeApi {
  detail?: string;
  erreurs?: { champ: string; message: string }[];
  usages?: UsageMedia[];
  modifiePar?: string;
  modifieLe?: string;
}

/** Image prête à afficher (reflet de `ImagePublique` côté API) : versions par format, dimensions, description. */
export interface ImagePublique {
  src: string;
  srcsetWebp: string;
  srcsetJpeg: string;
  largeur: number;
  hauteur: number;
  alt: string;
  altAbsente: boolean;
}

/**
 * Champs d'un `Media`, dans le même ordre que le contrat OpenAPI. Le type ci-dessous échoue à la compilation si un champ
 * de l'interface manque ici ; `media.contrat.spec.ts` compare cette liste au contrat `medias-api.yaml`.
 */
export const CHAMPS_MEDIA = [
  'id',
  'nomOrigine',
  'typeMime',
  'emplacement',
  'ratio',
  'largeur',
  'hauteur',
  'poids',
  'recadrage',
  'revision',
  'variantes',
  'apercu',
  'apercuComplet',
  'altFr',
  'altAr',
  'descriptionFrManquante',
  'descriptionArManquante',
  'televersePar',
  'televerseLe',
  'version',
] as const satisfies readonly (keyof Media)[];

/** Vaut `never` (erreur de compilation) si `CHAMPS_MEDIA` oublie un champ de `Media`. */
export type ChampsMediaOublies = Exclude<keyof Media, (typeof CHAMPS_MEDIA)[number]>;
export const aucunChampOublie: ChampsMediaOublies extends never ? true : false = true;
