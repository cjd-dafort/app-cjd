/** Types alignés sur specs/003-gestion-medias/contracts/medias-api.yaml. */
export type Slot = 'HERO' | 'ACTION' | 'NEWS' | 'PORTRAIT' | 'CLUB_LOGO' | 'PARTNER_LOGO';

/** Zone visible, en pixels de l'original redressé. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Format d'un cadrage (SPEC 032 : accueil en 27:20, cartes en 12:7 ; « mise en avant » d'une action en 16:9). */
export type Ratio = '27:20' | '12:7' | '16:9' | '1:1' | '4:5';

export interface Variant {
  width: number;
  height: number;
  format: 'webp' | 'jpg' | 'svg';
  url: string;
  weight: number;
}

export interface Media {
  id: string;
  originalName: string;
  typeMime: string;
  slot: Slot;
  ratio: Ratio;
  /** Format du cadrage « mise en avant » (action : `16:9`), sinon `null` (SPEC 003.1). */
  featuredRatio: '16:9' | null;
  width: number;
  height: number;
  weight: number;
  crop: Crop | null;
  /** Cadrage « mise en avant » enregistré ; `null` = 16:9 centré par défaut. */
  featuredCrop: Crop | null;
  revision: number;
  variants: Variant[];
  preview: string;
  /** Photo entière (route authentifiée) pour l'écran de recadrage ; absente pour un SVG. */
  previewComplete: string | null;
  altFr: string | null;
  altAr: string | null;
  missingFrDescription: boolean;
  missingArDescription: boolean;
  uploadedBy: string;
  uploadedAt: string;
  version: number;
}

/** Les champs absents ne sont pas modifiés ; `recadrage: null` rétablit le recadrage centré. */
export interface ModificationMedia {
  version: number;
  crop?: Crop | null;
  /** Photo d'action seulement (SPEC 003.1). */
  featuredCrop?: Crop | null;
  altFr?: string | null;
  altAr?: string | null;
}

export interface UsageMedia {
  type: string;
  contentId: string;
  label: string;
}

/** Évolution d'un envoi : progression en pourcents, puis le média créé. */
export type EventUpload =
  { type: 'progress'; percent: number } | { type: 'finished'; media: Media };

/** Poids maximal d'un fichier envoyé (FR-001). */
export const WEIGHT_MAX_BYTES = 15 * 1024 * 1024;

/** Erreur de l'API (RFC 9457) telle que la lit l'interface. */
export interface ProblemApi {
  detail?: string;
  errors?: { field: string; message: string }[];
  usages?: UsageMedia[];
  updatedBy?: string;
  updatedAt?: string;
}

/** Image prête à afficher (reflet de `ImagePublique` côté API) : versions par format, dimensions, description. */
export interface PublicImage {
  src: string;
  srcsetWebp: string;
  srcsetJpeg: string;
  width: number;
  height: number;
  alt: string;
  missingAlt: boolean;
}

/**
 * Champs d'un `Media`, dans le même ordre que le contrat OpenAPI. Le type ci-dessous échoue à la compilation si un champ
 * de l'interface manque ici ; `media.contrat.spec.ts` compare cette liste au contrat `medias-api.yaml`.
 */
export const FIELDS_MEDIA = [
  'id',
  'originalName',
  'typeMime',
  'slot',
  'ratio',
  'featuredRatio',
  'width',
  'height',
  'weight',
  'crop',
  'featuredCrop',
  'revision',
  'variants',
  'preview',
  'previewComplete',
  'altFr',
  'altAr',
  'missingFrDescription',
  'missingArDescription',
  'uploadedBy',
  'uploadedAt',
  'version',
] as const satisfies readonly (keyof Media)[];

/** Vaut `never` (erreur de compilation) si `CHAMPS_MEDIA` oublie un champ de `Media`. */
export type FieldsMediaForgotten = Exclude<keyof Media, (typeof FIELDS_MEDIA)[number]>;
export const noneFieldForgotten: FieldsMediaForgotten extends never ? true : false = true;
