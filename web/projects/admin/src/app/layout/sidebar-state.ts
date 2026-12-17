import { Injectable, signal } from '@angular/core';

/** Clé du navigateur qui garde l'état réduit du menu (SPEC 026, FR-006) : `'1'` réduit, `'0'` déplié. */
export const SIDEBAR_COLLAPSED_KEY = 'cjd-bo-sidebar-collapsed';

/**
 * État du menu latéral de l'ordinateur (SPEC 026) : réduit ou déplié, gardé dans le navigateur. Lu par le menu
 * (`bo-sidebar`) et par la coque (`bo-shell`), qui élargit la zone de contenu quand le menu est réduit. Aucune donnée
 * personnelle ; si le stockage est indisponible, le menu reste déplié, sans erreur.
 */
@Injectable({ providedIn: 'root' })
export class SidebarState {
  private readonly state = signal(readCollapsed());

  readonly collapsed = this.state.asReadonly();

  toggle(): void {
    this.setCollapsed(!this.state());
  }

  setCollapsed(collapsed: boolean): void {
    this.state.set(collapsed);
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
