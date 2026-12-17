import { UiIconName } from 'ui';
import { Role } from '../auth/auth.models';

/**
 * Entrée de navigation : seule définition lue par le menu latéral, la barre d'onglets et l'écran « Plus »
 * (SPEC 016, FR-003). Une spec qui livre un écran passe `delivered` à `true` et déclare sa route dans `app.routes.ts` ;
 * un test vérifie que les deux restent d'accord.
 */
export interface NavItem {
  id: string;
  label: string;
  /** Libellé court dans la barre d'onglets, s'il diffère (maquette : « Accueil » pour le tableau de bord). */
  tabLabel?: string;
  route: string;
  /** Ancre dans la page (ex. « Partenaires » dans l'écran du bureau). */
  fragment?: string;
  icon: UiIconName;
  /** Rôles qui voient l'entrée : ergonomie seulement, l'API et les gardes de route restent l'autorité. */
  roles: Role[];
  /** L'écran existe. Sinon l'entrée n'est jamais affichée (pas de lien mort). */
  delivered: boolean;
  /** Rang dans la barre d'onglets du bureau (1 à 4 ; « Plus » est toujours le dernier). */
  tab?: number;
  /** Rang dans la barre d'onglets du trésorier (rôle de la SPEC 013). */
  treasurerTab?: number;
}

export interface NavGroup {
  /** Titre du groupe ; vide pour l'entrée seule du tableau de bord. */
  title: string;
  items: NavItem[];
}

/** Contenus du site : administrateurs et éditeurs. */
const ALL: Role[] = ['ADMIN', 'EDITOR'];
const ADMIN: Role[] = ['ADMIN'];
/** Finances (SPEC 013 à 015) : administrateurs et trésorier. */
const FINANCE: Role[] = ['ADMIN', 'TREASURER'];
/** Tout le monde (tableau de bord). */
const EVERYONE: Role[] = ['ADMIN', 'EDITOR', 'TREASURER'];

export const NAV_GROUPS: NavGroup[] = [
  {
    title: '',
    items: [
      {
        id: 'dashboard',
        label: 'Tableau de bord',
        tabLabel: 'Accueil',
        route: '/',
        icon: 'home',
        roles: EVERYONE,
        delivered: true,
        tab: 1,
        treasurerTab: 1,
      },
    ],
  },
  {
    title: 'Contenu du site',
    items: [
      {
        id: 'home-page',
        label: 'Page d’accueil',
        route: '/home-page',
        icon: 'home',
        roles: ADMIN,
        delivered: true,
      },
      {
        id: 'findings',
        label: 'Constat et résultats',
        route: '/findings',
        icon: 'chart',
        roles: ADMIN,
        delivered: true,
      },
      {
        id: 'actions',
        label: 'Actions',
        route: '/actions',
        icon: 'book',
        roles: ALL,
        delivered: true,
        tab: 2,
      },
      {
        id: 'news',
        label: 'Actualités',
        route: '/news',
        icon: 'news',
        roles: ALL,
        delivered: true,
        tab: 3,
      },
      {
        id: 'about',
        label: 'Qui sommes-nous',
        route: '/about',
        icon: 'building',
        roles: ALL,
        delivered: true,
      },
      {
        id: 'board',
        label: 'Bureau',
        route: '/board',
        icon: 'users',
        roles: ALL,
        delivered: true,
      },
      {
        id: 'partners',
        label: 'Partenaires',
        route: '/board',
        fragment: 'partners',
        icon: 'building',
        roles: ALL,
        delivered: true,
      },
    ],
  },
  {
    title: 'Échanges',
    items: [
      {
        id: 'messages',
        label: 'Messages',
        route: '/messages',
        icon: 'mail',
        roles: ALL,
        delivered: true,
        tab: 4,
      },
    ],
  },
  {
    title: 'Finances',
    items: [
      {
        id: 'cash',
        label: 'Caisse',
        route: '/cash',
        icon: 'cash',
        roles: FINANCE,
        delivered: true,
        treasurerTab: 2,
      },
      {
        id: 'dues',
        label: 'Cotisations',
        route: '/dues',
        icon: 'member-check',
        roles: FINANCE,
        delivered: true,
        treasurerTab: 3,
      },
      {
        id: 'cards',
        label: 'Cartes de membre',
        route: '/cards',
        icon: 'id-card',
        roles: FINANCE,
        delivered: true,
      },
      {
        id: 'reports',
        label: 'Rapports',
        route: '/reports',
        icon: 'chart',
        roles: FINANCE,
        delivered: true,
        treasurerTab: 4,
      },
    ],
  },
  {
    title: 'Réglages',
    items: [
      {
        id: 'settings',
        label: 'Paramètres du site',
        route: '/settings',
        icon: 'settings',
        roles: ADMIN,
        delivered: true,
      },
      {
        id: 'users',
        label: 'Utilisateurs',
        route: '/settings/users',
        icon: 'user',
        roles: ADMIN,
        delivered: true,
      },
      {
        id: 'activity',
        label: 'Journal d’activité',
        route: '/activity',
        icon: 'list',
        roles: ADMIN,
        delivered: true,
      },
    ],
  },
];

/** Libellé français d'un rôle (carte de la personne connectée). */
export function roleLabel(role: Role): string {
  return { ADMIN: 'Administrateur', EDITOR: 'Éditeur', TREASURER: 'Trésorier' }[role];
}
