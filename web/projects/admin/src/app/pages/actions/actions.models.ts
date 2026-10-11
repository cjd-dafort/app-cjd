import { PublicationStatus } from '../../shared/bo-publication-header';

/** Types alignés sur specs/006-actions/contracts/actions-api.yaml. */
export interface BilingualText {
  fr: string | null;
  ar: string | null;
}

export interface ActionResult {
  admitted: number | null;
  total: number | null;
  label: BilingualText;
}

export interface ActionContent {
  photoId: string | null;
  /** Date ISO (`2026-07-04`). */
  date: string | null;
  /** Année de début : 2025 = « 2025-2026 ». */
  schoolYear: number | null;
  place: BilingualText;
  title: BilingualText;
  description: BilingualText;
  shortNote: BilingualText;
  featured: boolean;
  results: ActionResult[];
}

export interface ActionInput extends ActionContent {
  /** Absente à la création. */
  version?: number;
}

export interface ActionAdmin {
  id: string;
  version: number;
  status: PublicationStatus;
  working: ActionContent;
  photo: { src: string; alt: string | null } | null;
  updatedBy: string | null;
  updatedAt: string | null;
  publishedAt: string | null;
  /** Chemins des champs arabes vides dont le français est rempli (`description`, `results[1].label`…). */
  emptyArFields: string[];
  completeness: { filled: number; total: number };
}

export interface SchoolYearOption {
  start: number;
  label: string;
}

export interface ActionListItem {
  id: string;
  title: string | null;
  schoolYear: number;
  position: number;
  featured: boolean;
  status: PublicationStatus;
  arIncomplete: boolean;
  thumbnail: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface ActionList {
  schoolYears: SchoolYearOption[];
  currentSchoolYear: number;
  canDelete: boolean;
  actions: ActionListItem[];
}

export interface Warning {
  field: string;
  message: string;
}

export interface ActionPublicationResult {
  action: ActionAdmin;
  warnings: Warning[];
  unfeatured: string[];
}

export interface PreviewLink {
  url: string;
  expiresAt: string;
}

export type Language = 'fr' | 'ar';

/** Limites en points de code (research.md R-11). */
export const LIMITS = {
  title: 140,
  place: 80,
  description: 300,
  shortNote: 80,
  resultLabel: 120,
  results: 4,
} as const;

/** Les quatre champs textuels bilingues, dans l'ordre de l'écran. */
export const TEXT_FIELDS = ['title', 'place', 'description', 'shortNote'] as const;
export type TextField = (typeof TEXT_FIELDS)[number];

/** Propriétés de premier niveau, pour les tests de contrat. */
export const FIELDS_INPUT = [
  'version',
  'photoId',
  'date',
  'schoolYear',
  'place',
  'title',
  'description',
  'shortNote',
  'featured',
  'results',
] as const;
export const FIELDS_ACTION_ADMIN = [
  'id',
  'version',
  'status',
  'working',
  'photo',
  'updatedBy',
  'updatedAt',
  'publishedAt',
  'emptyArFields',
  'completeness',
] as const;
export const FIELDS_LIST = ['schoolYears', 'currentSchoolYear', 'canDelete', 'actions'] as const;
