import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BoToastHost } from '../shared/undo-toast';
import { BoLeaveDialog } from '../shared/unsaved-changes';
import { BoSidebar } from './bo-sidebar';
import { BoTabBar } from './bo-tab-bar';
import { SidebarState } from './sidebar-state';

/**
 * Coque du backoffice (SPEC 016) : menu latéral dès 1024 px, barre d'onglets en dessous, et la page courante au
 * centre. Les pages gardent leur propre `<main>` : la coque ne pose donc pas de second repère principal. La bascule
 * se fait en CSS seul (`lg:`), sans rechargement ni perte de la page courante.
 */
@Component({
  selector: 'bo-shell',
  imports: [RouterOutlet, BoSidebar, BoTabBar, BoToastHost, BoLeaveDialog],
  template: `
    <a
      href="#content"
      class="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-30 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-navy"
      (click)="skipToContent($event)"
      >Aller au contenu</a
    >
    <div
      class="min-h-dvh lg:grid"
      [class]="
        sidebar.collapsed()
          ? 'lg:grid-cols-[72px_minmax(0,1fr)]'
          : 'lg:grid-cols-[264px_minmax(0,1fr)]'
      "
    >
      <bo-sidebar />
      <div id="content" tabindex="-1" class="min-w-0 pb-24 outline-none focus:outline-none lg:pb-0">
        <router-outlet />
      </div>
    </div>
    <bo-tab-bar />
    <bo-toast-host />
    <bo-leave-dialog />
  `,
})
export class BoShell {
  /** SPEC 026 : menu réduit, la zone de contenu s'élargit d'autant (264 → 72 px). */
  protected readonly sidebar = inject(SidebarState);

  /** Le lien d'évitement ne change pas l'adresse (balise `base` du backoffice) : il déplace seulement le focus. */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('content')?.focus();
  }
}
