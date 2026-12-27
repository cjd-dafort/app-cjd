import { AuditLogEntry } from './activity.models';

export interface ActivityView {
  label: string;
  route: string;
}

const CONTENT: Record<string, ActivityView> = {
  ACTION: { label: 'Actions', route: '/actions' },
  NEWS: { label: 'Actualités', route: '/news' },
  ABOUT: { label: 'Qui sommes-nous', route: '/about' },
  BOARD_MEMBER: { label: 'Bureau et partenaires', route: '/board' },
  PARTNER: { label: 'Bureau et partenaires', route: '/board' },
  AUDIENCE: { label: 'Bureau et partenaires', route: '/board' },
  HERO: { label: 'Page d’accueil', route: '/home-page' },
  FINDINGS: { label: 'Constat et résultats', route: '/findings' },
};

const DOMAINS: Partial<Record<AuditLogEntry['domain'], ActivityView>> = {
  MESSAGES: { label: 'Messages', route: '/messages' },
  CASH: { label: 'Caisse', route: '/cash' },
  MEMBERS: { label: 'Membres', route: '/members' },
  CARDS: { label: 'Cartes de membre', route: '/cards' },
  REPORTS: { label: 'Rapports', route: '/reports' },
  USERS: { label: 'Utilisateurs', route: '/settings/users' },
  SETTINGS: { label: 'Paramètres du site', route: '/settings' },
};

/** Écran d'où vient une ligne du journal (SPEC 030, FR-015) ; aucun pour une connexion ou un domaine « Autre ». */
export function viewOf(entry: AuditLogEntry): ActivityView | null {
  const content = entry.contentType ?? '';
  if (content.startsWith('DUE')) {
    return { label: 'Cotisations', route: '/dues' };
  }
  if (entry.domain === 'CONTENT') {
    return CONTENT[content] ?? null;
  }
  return DOMAINS[entry.domain] ?? null;
}
