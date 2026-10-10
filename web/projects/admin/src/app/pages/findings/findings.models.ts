import { PublicationStatus } from '../../shared/bo-publication-header';

/** Types alignés sur specs/005-constat-resultats/contracts/findings-api.yaml. */
export interface BilingualText {
  fr: string | null;
  ar: string | null;
}

export interface KeyFigure {
  value: string | null;
  label: BilingualText;
}

export interface ExamResult {
  admitted: number | null;
  total: number | null;
  label: BilingualText;
  toConfirm: boolean;
}

export interface FindingsContent {
  title: BilingualText;
  explanation: BilingualText;
  keyFigures: KeyFigure[];
  examResults: ExamResult[];
}

export interface FindingsInput extends FindingsContent {
  version: number;
}

export interface FindingsAdmin {
  version: number;
  status: PublicationStatus;
  /** Version de travail effective (brouillon, sinon version publiée). */
  working: FindingsContent;
  updatedBy: string | null;
  updatedAt: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  /** Chemins des champs arabes vides dont le français est rempli (`title`, `examResults[1].label`…). */
  emptyArFields: string[];
  toConfirmCount: number;
}

export interface Warning {
  field: string;
  message: string;
}

export interface FindingsPublicationResult {
  findings: FindingsAdmin;
  warnings: Warning[];
}

export interface PreviewLink {
  url: string;
  expiresAt: string;
}

export type Language = 'fr' | 'ar';

/** Limites en points de code (data-model.md, R-05) et bornes des listes. */
export const LIMITS = {
  title: 140,
  explanation: 600,
  value: 12,
  keyFigureLabel: 80,
  examResultLabel: 160,
  keyFigures: 2,
  examResults: 8,
} as const;

/** Propriétés de premier niveau, pour les tests de contrat. */
export const FIELDS_INPUT = [
  'version',
  'title',
  'explanation',
  'keyFigures',
  'examResults',
] as const;
export const FIELDS_FINDINGS_ADMIN = [
  'version',
  'status',
  'working',
  'updatedBy',
  'updatedAt',
  'publishedBy',
  'publishedAt',
  'emptyArFields',
  'toConfirmCount',
] as const;
export const FIELDS_KEY_FIGURE = ['value', 'label'] as const;
export const FIELDS_EXAM_RESULT = ['admitted', 'total', 'label', 'toConfirm'] as const;
