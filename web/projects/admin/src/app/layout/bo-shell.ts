import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BoSidebar } from './bo-sidebar';
import { BoTabBar } from './bo-tab-bar';
import { PwaService } from './pwa.service';

/**
 * Coque du backoffice (SPEC 016) : menu latéral dès 1024 px, barre d'onglets en dessous, et la page courante au
 * centre. Les pages gardent leur propre `<main>` : la coque ne pose donc pas de second repère principal. La bascule
 * se fait en CSS seul (`lg:`), sans rechargement ni perte de la page courante.
 *
 * SPEC 018 : « Installer » et l'aide iOS se placent dans la colonne de contenu, après « Aller au contenu ». Les
 * états « Hors connexion » et « Recharger » sont posés à la racine (`BoPwaStatus`).
 */
@Component({
  selector: 'bo-shell',
  imports: [RouterOutlet, BoSidebar, BoTabBar],
  template: `
    <a
      href="#content"
      class="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-navy"
      (click)="skipToContent($event)"
      >Aller au contenu</a
    >
    <div class="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <bo-sidebar />
      <div id="content" tabindex="-1" class="min-w-0 pb-24 outline-none focus:outline-none lg:pb-0">
        @if (pwa.installAvailable()) {
          <aside
            aria-label="Installer le backoffice"
            class="mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold bg-white px-4 py-3 text-navy lg:mx-8"
          >
            <span>Installer le backoffice sur cet appareil</span>
            <button
              type="button"
              class="min-h-11 rounded-lg bg-navy px-4 font-semibold text-white"
              (click)="install()"
            >
              Installer
            </button>
          </aside>
        }
        @if (pwa.iosInstallHint()) {
          <aside
            aria-label="Installation sur iPhone ou iPad"
            class="mx-3 mt-3 flex items-center justify-between gap-3 rounded-xl border border-gold bg-white py-1 ps-4 pe-1 text-sm text-navy lg:mx-8"
          >
            <span>Dans Safari, touchez Partager, puis « Ajouter à l’écran d’accueil ».</span>
            <button
              type="button"
              class="min-h-11 min-w-11 shrink-0 rounded-lg font-semibold"
              aria-label="Fermer l’aide d’installation"
              (click)="dismissIosHint()"
            >
              ✕
            </button>
          </aside>
        }
        <router-outlet />
      </div>
    </div>
    <bo-tab-bar />
  `,
})
export class BoShell {
  protected readonly pwa = inject(PwaService);

  /** Le lien d'évitement déplace seulement le focus. */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('content')?.focus();
  }

  /** Fermer l'aide iOS retire le bouton qui a le focus : le focus va au contenu plutôt que sur `body`. */
  protected dismissIosHint(): void {
    this.pwa.dismissIosHint();
    document.getElementById('content')?.focus();
  }

  /** Après une installation acceptée, la bannière disparaît : le focus va au contenu plutôt que sur `body`. */
  protected async install(): Promise<void> {
    if (await this.pwa.install()) document.getElementById('content')?.focus();
  }
}
