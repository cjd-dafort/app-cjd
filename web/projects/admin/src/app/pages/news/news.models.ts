import { PublicationStatus } from '../../shared/bo-publication-header';

export type Language = 'fr' | 'ar';

export interface BilingualText {
  fr: string | null;
  ar: string | null;
}

/** Saisie d'une actualité (specs/010-actualites/contracts/news-api.yaml). */
export interface NewsInput {
  version?: number | null;
  coverId: string | null;
  displayDate: string | null;
  title: BilingualText;
  summary: BilingualText;
  body: BilingualText;
}

export interface NewsAdmin {
  id: string;
  version: number;
  status: PublicationStatus;
  slug: string;
  slugLocked: boolean;
  hasDraft: boolean;
  working: NewsInput;
  cover: { src: string; alt: string | null } | null;
  scheduledFor: string | null;
  publishedAt: string | null;
  author: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
  emptyArFields: string[];
}

export interface SharePreview {
  url: string;
  title: string | null;
  description: string | null;
  image: { url: string; width: number; height: number } | null;
}

/** Longueurs maximales (FR-001). */
export const LIMITS = { title: 100, summary: 200, body: 20000 } as const;

export const STATUS_LABELS: Record<PublicationStatus, string> = {
  DRAFT: 'Brouillon',
  SCHEDULED: 'Programmé',
  PUBLISHED: 'Publié',
  PUBLISHED_MODIFIED: 'Modifications non publiées',
};

/** Ton de la pastille d'état (maquettes : vert publié, bleu programmé, gris brouillon). */
export function statusTone(status: PublicationStatus): 'success' | 'warning' | 'neutral' | 'info' {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'PUBLISHED_MODIFIED':
      return 'warning';
    case 'SCHEDULED':
      return 'info';
    default:
      return 'neutral';
  }
}

/**
 * Heure locale de Nouakchott (UTC toute l'année, sans heure d'été) ↔ instant ISO : `2026-10-05T09:00` ↔
 * `2026-10-05T09:00:00Z`.
 */
export function localToInstant(local: string): string {
  return `${local}:00Z`;
}

export function instantToLocal(instant: string): string {
  return new Date(instant).toISOString().slice(0, 16);
}
