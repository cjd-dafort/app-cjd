import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

/** Clé du navigateur qui garde l'état réduit du menu (SPEC 026, FR-006) : `'1'` réduit, `'0'` déplié. */
export const SIDEBAR_COLLAPSED_KEY = 'cjd-bo-sidebar-collapsed';

/** Jusqu'à cette largeur, le menu est réduit d'office (SPEC 030, FR-003). */
export const NARROW_SIDEBAR_QUERY = '(max-width: 1300px)';

/**
 * État du menu latéral de l'ordinateur (SPEC 026, SPEC 030) : réduit ou déplié. Lu par le menu (`bo-sidebar`) et par la
 * coque (`bo-shell`), qui élargit la zone de contenu quand le menu est réduit. Le choix est gardé dans le navigateur ;
 * dans une fenêtre étroite, le menu est réduit d'office et une bascule vaut jusqu'au prochain élargissement, sans
 * écraser ce choix. Aucune donnée personnelle ; si le stockage est indisponible, rien n'est gardé, sans erreur.
 */
@Injectable({ providedIn: 'root' })
export class SidebarState {
  private readonly stored = signal(readCollapsed());
  private readonly narrow = signal(false);
  private readonly narrowChoice = signal(true);

  readonly collapsed = computed(() => (this.narrow() ? this.narrowChoice() : this.stored()));

  constructor() {
    if (typeof matchMedia !== 'function') {
      return;
    }
    const query = matchMedia(NARROW_SIDEBAR_QUERY);
    this.narrow.set(query.matches);
    const follow = (event: { matches: boolean }) => {
      this.narrow.set(event.matches);
      this.narrowChoice.set(true);
    };
    query.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
  }

  toggle(): void {
    this.setCollapsed(!this.collapsed());
  }

  setCollapsed(collapsed: boolean): void {
    if (this.narrow()) {
      this.narrowChoice.set(collapsed);
      return;
    }
    this.stored.set(collapsed);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // Stockage indisponible (navigation privée, quota) : l'état vaut pour cette visite seulement.
    }
  }
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}
