import { Injectable, computed, effect, inject } from '@angular/core';
import { SessionService } from '../auth/session.service';
import { MessagesCounter } from '../pages/messages/messages-counter';
import { SettingsService } from '../pages/settings/settings.service';
import { NAV_GROUPS, NavItem } from './navigation';

/** Entrée prête à afficher : l'entrée de navigation et sa pastille éventuelle. */
export interface NavEntry extends NavItem {
  badge: string | null;
}

export interface NavEntryGroup {
  title: string;
  items: NavEntry[];
}

/** Entrée « Plus » de la barre d'onglets : ouvre l'écran qui regroupe le reste de la navigation. */
const MORE: NavEntry = {
  id: 'more',
  label: 'Plus',
  route: '/more',
  icon: 'more',
  roles: ['ADMIN', 'EDITOR', 'TREASURER'],
  delivered: true,
  badge: null,
};

/**
 * Navigation du backoffice (SPEC 016) : filtre la définition unique de `navigation.ts` par rôle et par écrans livrés,
 * et calcule les pastilles : « N à compléter » des paramètres (SPEC 002) et messages non lus (SPEC 009).
 */
@Injectable({ providedIn: 'root' })
export class NavigationService {
  private readonly session = inject(SessionService);
  private readonly settings = inject(SettingsService);
  private readonly messages = inject(MessagesCounter);

  constructor() {
    effect(() => {
      if (this.session.isAdmin()) {
        void this.settings.summary();
      }
    });
    // Pastille « Messages » (SPEC 009) : suivie tant qu'un administrateur ou un éditeur est connecté.
    effect(() => {
      const role = this.session.user()?.role;
      if (role === 'ADMIN' || role === 'EDITOR') {
        this.messages.start();
      } else {
        this.messages.stop();
      }
    });
  }

  /** Pastille de chaque entrée : « N à compléter » sur les paramètres (administrateur), messages non lus. */
  private readonly badges = computed<Record<string, string>>(() => {
    const count = this.settings.fieldsToComplete();
    const result: Record<string, string> = {};
    if (this.session.isAdmin() && count !== null && count > 0) {
      result['settings'] = `${count} à compléter`;
    }
    const unread = this.messages.unread();
    if (unread !== null && unread > 0) {
      result['messages'] = String(unread);
    }
    return result;
  });

  private readonly visible = computed<NavEntryGroupSource[]>(() => {
    const role = this.session.user()?.role;
    if (!role) {
      return [];
    }
    return NAV_GROUPS.map((group) => ({
      title: group.title,
      items: group.items.filter((item) => item.delivered && item.roles.includes(role)),
    })).filter((group) => group.items.length > 0);
  });

  private entry(item: NavItem): NavEntry {
    return { ...item, badge: this.badges()[item.id] ?? null };
  }

  /** Menu latéral : tous les groupes visibles, dans l'ordre de la maquette. */
  readonly sidebarGroups = computed<NavEntryGroup[]>(() =>
    this.visible().map((group) => ({
      title: group.title,
      items: group.items.map((item) => this.entry(item)),
    })),
  );

  /**
   * Barre d'onglets : les entrées à onglet visibles (au plus quatre), puis « Plus ». Le trésorier a son propre jeu
   * d'onglets (`treasurerTab`, SPEC 013).
   */
  readonly tabs = computed<NavEntry[]>(() => {
    const rank = (item: NavItem) =>
      this.session.user()?.role === 'TREASURER' ? item.treasurerTab : item.tab;
    const items = this.visible()
      .flatMap((group) => group.items)
      .filter((item) => rank(item) !== undefined)
      .sort((a, b) => (rank(a) ?? 0) - (rank(b) ?? 0))
      .slice(0, 4);
    return [...items.map((item) => this.entry(item)), MORE];
  });

  /** Écran « Plus » : ce qui n'est ni dans les onglets ni le tableau de bord, par groupe. */
  readonly moreGroups = computed<NavEntryGroup[]>(() => {
    const inTabs = new Set(this.tabs().map((tab) => tab.id));
    return this.visible()
      .map((group) => ({
        title: group.title,
        items: group.items
          .filter((item) => !inTabs.has(item.id) && item.id !== 'dashboard')
          .map((item) => this.entry(item)),
      }))
      .filter((group) => group.items.length > 0);
  });
}

interface NavEntryGroupSource {
  title: string;
  items: NavItem[];
}
