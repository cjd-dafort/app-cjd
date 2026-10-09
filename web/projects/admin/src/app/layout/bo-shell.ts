import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BoSidebar } from './bo-sidebar';
import { BoTabBar } from './bo-tab-bar';

/**
 * Coque du backoffice (SPEC 016) : menu latéral dès 1024 px, barre d'onglets en dessous, et la page courante au
 * centre. Les pages gardent leur propre `<main>` : la coque ne pose donc pas de second repère principal. La bascule
 * se fait en CSS seul (`lg:`), sans rechargement ni perte de la page courante.
 */
@Component({
  selector: 'bo-shell',
  imports: [RouterOutlet, BoSidebar, BoTabBar],
  template: `
    <a
      href="#content"
      class="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-30 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-navy"
      (click)="skipToContent($event)"
      >Aller au contenu</a
    >
    <div class="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <bo-sidebar />
      <div id="content" tabindex="-1" class="min-w-0 pb-24 outline-none focus:outline-none lg:pb-0">
        <router-outlet />
      </div>
    </div>
    <bo-tab-bar />
  `,
})
export class BoShell {
  /** Le lien d'évitement ne change pas l'adresse (balise `base` du backoffice) : il déplace seulement le focus. */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('content')?.focus();
  }
}
