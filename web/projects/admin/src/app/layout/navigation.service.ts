import { IsActiveMatchOptions } from '@angular/router';
import { Injectable, computed, effect, inject } from '@angular/core';
import { SessionService } from '../auth/session.service';
import { MessagesCounter } from '../pages/messages/messages-counter';
import { SettingsService } from '../pages/settings/settings.service';
import { UiIconName } from 'ui';
import { NAV_GROUPS, NavItem } from './navigation';

/** Entrée prête à afficher : l'entrée de navigation et sa pastille éventuelle. */
export interface NavEntry extends NavItem {
  badge: string | null;
}

export interface NavEntryGroup {
  id: string;
  title: string;
  icon: UiIconName;
  items: NavEntry[];
  /**
   * Total des éléments à traiter du menu (SPEC 026, FR-003) : somme des pastilles numériques de ses entrées. Une
   * pastille qui n'est pas un nombre d'éléments (« N à compléter » des paramètres) n'y entre pas.
   */
  total: number;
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
 * et calcule les pastilles : « N à compléter » des paramètres (SPEC 002), messages non lus (SPEC 009) et dépenses à
 * valider (SPEC 026, administrateur ; l'API n'envoie le compteur qu'à lui).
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

  /**
   * Pastilles du seul menu latéral (SPEC 026, FR-003) : dépenses à valider sur « Caisse », pour l'administrateur.
   * La barre d'onglets et « Plus » restent ceux de la SPEC 016 (FR-009).
   */
  private readonly sidebarBadges = computed<Record<string, string>>(() => {
    const pending = this.messages.pendingExpenses();
    if (this.session.isAdmin() && pending !== null && pending > 0) {
      return { ...this.badges(), cash: String(pending) };
    }
    return this.badges();
  });

  private readonly visible = computed<NavEntryGroupSource[]>(() => {
    const role = this.session.user()?.role;
    if (!role) {
      return [];
    }
    return NAV_GROUPS.map((group) => ({
      id: group.id,
      title: group.title,
      icon: group.icon,
      items: group.items.filter((item) => item.delivered && item.roles.includes(role)),
    })).filter((group) => group.items.length > 0);
  });

  private entry(item: NavItem, badges = this.badges()): NavEntry {
    return { ...item, badge: badges[item.id] ?? null };
  }

  private group(source: NavEntryGroupSource, items: NavEntry[]): NavEntryGroup {
    const total = items
      .map((item) => item.badge)
      .filter((badge): badge is string => badge !== null && /^\d+$/.test(badge))
      .reduce((sum, badge) => sum + Number(badge), 0);
    return { id: source.id, title: source.title, icon: source.icon, items, total };
  }

  /** Menu latéral : tous les groupes visibles, dans l'ordre de la maquette. */
  readonly sidebarGroups = computed<NavEntryGroup[]>(() =>
    this.visible().map((group) =>
      this.group(
        group,
        [...group.items]
          .sort((a, b) => (a.sidebarRank ?? 0) - (b.sidebarRank ?? 0))
          .map((item) => this.entry(item, this.sidebarBadges())),
      ),
    ),
  );

  /**
   * Menu principal qui contient une adresse (SPEC 026, FR-002) : celui d'une entrée dont la route est l'adresse ou
   * l'un de ses parents (`/cash/42` relève de « Caisse »). `null` pour le tableau de bord ou une adresse hors menu.
   */
  groupIdFor(url: string): string | null {
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    for (const group of NAV_GROUPS) {
      if (group.id === 'dashboard') {
        continue;
      }
      if (group.items.some((item) => path === item.route || path.startsWith(item.route + '/'))) {
        return group.id;
      }
    }
    return null;
  }

  /**
   * Une entrée reste marquée sur ses sous-pages (`/members/42`), sauf si une autre entrée partage sa route ou en
   * dépend : l'accueil, « Paramètres du site » et « Utilisateurs », « Bureau » et « Partenaires ».
   */
  marksOnlyExact(entry: NavItem): boolean {
    return NAV_GROUPS.flatMap((group) => group.items).some(
      (item) =>
        item.id !== entry.id &&
        (item.route === entry.route || item.route.startsWith(entry.route.replace(/\/$/, '') + '/')),
    );
  }

  /**
   * Quand une entrée se marque comme courante. « Bureau » et « Partenaires » mènent au même écran : seule l'ancre les
   * distingue.
   */
  activeOptions(entry: NavItem): IsActiveMatchOptions | { exact: boolean } {
    const twin = NAV_GROUPS.flatMap((group) => group.items).some(
      (item) =>
        item.id !== entry.id && item.route === entry.route && item.fragment !== entry.fragment,
    );
    return twin
      ? { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'exact' }
      : { exact: this.marksOnlyExact(entry) };
  }

  /** Vrai sur « Plus » et sur les écrans qu'il regroupe, sous-pages comprises (BO-Mobile-Registre). */
  isUnderMore(url: string): boolean {
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    const under = (route: string) => path === route || path.startsWith(route + '/');
    return (
      under(MORE.route) ||
      (!this.tabs().some((tab) => tab.route !== '/' && under(tab.route)) &&
        this.moreGroups().some((group) => group.items.some((item) => under(item.route))))
    );
  }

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
      .map((group) =>
        this.group(
          group,
          group.items
            .filter((item) => !inTabs.has(item.id) && item.id !== 'dashboard' && !item.sidebarOnly)
            .map((item) => this.entry(item)),
        ),
      )
      .filter((group) => group.items.length > 0);
  });
}

interface NavEntryGroupSource {
  id: string;
  title: string;
  icon: UiIconName;
  items: NavItem[];
}
