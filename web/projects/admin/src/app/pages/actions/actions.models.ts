import { PublicationStatus } from '../../shared/bo-publication-header';

/** Types alignés sur specs/006-actions/contracts/actions-api.yaml. */
export interface BilingualText {
  fr: string | null;
  ar: string | null;
}

export interface ActionResult {
  /** Valeur affichée telle quelle : « 11 / 34 », « 57 » (SPEC 006.3). */
  value: string | null;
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
  /** Lieu en français et date (SPEC 032, liste sur ordinateur). */
  place: string | null;
  date: string | null;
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

/** Mise à la une directe (SPEC 006.3, contracts/action-editor-api.yaml). */
export interface FeaturedResult {
  action: ActionAdmin;
  unfeatured: string[];
}

export interface PreviewLink {
  url: string;
  expiresAt: string;
}

export type Language = 'fr' | 'ar';

/** Historique des versions (SPEC 006.2) : types alignés sur contracts/action-revisions-api.yaml. */
export type RevisionKind = 'CREATED' | 'SAVED' | 'PUBLISHED' | 'RESTORED';
export type RevisionRole = 'WORKING' | 'ONLINE' | 'PAST';

export interface RevisionChange {
  /** `photo`, `date`, `schoolYear`, `place`, `title`, `description`, `shortNote`, `featured` ou `results`. */
  field: string;
  language: Language | null;
  kind: 'ADDED' | 'MODIFIED' | 'REMOVED';
  /** Nombre de résultats concernés (`results` seulement). */
  count: number | null;
}

export interface Revision {
  id: string;
  kind: RevisionKind;
  role: RevisionRole;
  restorable: boolean;
  firstPublication: boolean;
  initial: boolean;
  restoredFromDate: string | null;
  createdAt: string;
  createdBy: string | null;
  changes: RevisionChange[];
  /** Contenu de la version, pour son détail sur ordinateur. */
  content: { title: string | null; titleAr: string | null; hasPhoto: boolean; results: number };
}

export interface RevisionPage {
  items: Revision[];
  hasMore: boolean;
}

export interface RestoreWarning {
  code: string;
  message: string;
}

export interface RestoreResult {
  action: ActionAdmin;
  unchanged: boolean;
  warnings: RestoreWarning[];
}

export const STATUS_LABELS: Record<PublicationStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  PUBLISHED_MODIFIED: 'Modifications non publiées',
  SCHEDULED: 'Programmé', // actualités seulement (SPEC 010)
};

export function statusTone(status: PublicationStatus): 'success' | 'warning' | 'neutral' {
  return status === 'PUBLISHED'
    ? 'success'
    : status === 'PUBLISHED_MODIFIED'
      ? 'warning'
      : 'neutral';
}

/** Actions d'une année dans l'ordre du site : celle à la une d'abord, puis la position. */
export function inSiteOrder(actions: readonly ActionListItem[], year: number): ActionListItem[] {
  return actions
    .filter((a) => a.schoolYear === year)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.position - b.position);
}

/** Limites en points de code (research.md R-11). */
export const LIMITS = {
  title: 140,
  place: 80,
  description: 300,
  shortNote: 80,
  resultLabel: 120,
  resultValue: 15,
  results: 3,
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
export const FIELDS_REVISION = [
  'id',
  'kind',
  'role',
  'restorable',
  'firstPublication',
  'initial',
  'restoredFromDate',
  'createdAt',
  'createdBy',
  'changes',
] as const;
export const FIELDS_REVISION_PAGE = ['items', 'hasMore'] as const;
export const FIELDS_RESTORE_RESULT = ['action', 'unchanged', 'warnings'] as const;
