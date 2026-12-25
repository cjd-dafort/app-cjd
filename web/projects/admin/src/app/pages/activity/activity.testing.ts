import { AuditLogChoices, AuditLogEntry } from './activity.models';

/** Données des tests du journal ; NOW : lundi 14 décembre 2026, 15:00 à Nouakchott. */
export const NOW = new Date('2026-12-14T15:00:00Z');

let nextId = 1;

export function entry(changes: Partial<AuditLogEntry> = {}): AuditLogEntry {
  return {
    id: nextId++,
    actorName: 'Fatoumata N.',
    actionLabel: 'a publié une action',
    detail: 'Journée d’orientation',
    changes: [],
    domain: 'CONTENT',
    domainLabel: 'Contenu',
    at: '2026-12-14T13:00:00Z',
    ...changes,
  };
}

export const ROLE_CHANGE = entry({
  actorName: 'Salou Camara',
  actionLabel: 'a changé un rôle',
  detail: 'Boubou Camara',
  changes: [{ field: null, from: 'Éditeur', to: 'Trésorier', masked: false }],
  domain: 'USERS',
  domainLabel: 'Utilisateurs',
  at: '2026-12-13T18:40:00Z',
});

export const PURGE = entry({
  actorName: 'Publication automatique',
  actionLabel: 'a purgé les messages',
  detail: '3 messages',
  domain: 'MESSAGES',
  domainLabel: 'Messages',
  at: '2026-09-28T16:02:00Z',
});

export const CHOICES: AuditLogChoices = {
  authors: [{ id: 'u2', name: 'Fatoumata N.' }],
  automatic: true,
  domains: [
    { value: 'CONTENT', label: 'Contenu' },
    { value: 'CASH', label: 'Caisse' },
  ],
  retention: { generalMonths: 24, financeMonths: 120 },
};
