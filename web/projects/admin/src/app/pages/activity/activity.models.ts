import { UiBadgeTone } from 'ui';

/** Types alignés sur specs/011.1-journal-activite/contracts/audit-log-api.yaml. */
export type ActivityDomain =
  | 'CONTENT'
  | 'MESSAGES'
  | 'CASH'
  | 'MEMBERS'
  | 'CARDS'
  | 'REPORTS'
  | 'USERS'
  | 'SETTINGS'
  | 'LOGIN'
  | 'OTHER';

/** Champ modifié ; `field` nul quand le détail suffit, `masked` pour une donnée sensible, un texte long ou une image. */
export interface ActivityChange {
  field: string | null;
  from: string | null;
  to: string | null;
  masked: boolean;
}

export interface AuditLogEntry {
  id: number;
  actorName: string;
  actionLabel: string;
  detail: string;
  changes: ActivityChange[];
  domain: ActivityDomain;
  domainLabel: string;
  at: string;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  total: number;
  page: number;
  size: number;
}

/** Choix des filtres et durées de conservation appliquées. */
export interface AuditLogChoices {
  authors: { id: string; name: string }[];
  automatic: boolean;
  domains: { value: ActivityDomain; label: string }[];
  retention: { generalMonths: number; financeMonths: number };
}

/** Filtres envoyés à l'API ; une valeur vide n'est pas envoyée. */
export interface AuditLogQuery {
  from: string;
  to: string;
  userId: string;
  automatic: boolean;
  domain: ActivityDomain | '';
  q: string;
}

/** Couleur de la pastille d'un domaine (BO-PC-Journal) ; le texte porte toujours le sens. */
export const DOMAIN_TONES: Record<ActivityDomain, UiBadgeTone> = {
  CONTENT: 'success',
  MESSAGES: 'info',
  CASH: 'warning',
  MEMBERS: 'neutral',
  CARDS: 'error-soft',
  REPORTS: 'neutral',
  USERS: 'info',
  SETTINGS: 'neutral',
  LOGIN: 'neutral',
  OTHER: 'neutral',
};
