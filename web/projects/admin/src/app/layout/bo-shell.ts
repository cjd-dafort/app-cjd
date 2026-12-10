import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BoSidebar } from './bo-sidebar';
import { BoTabBar } from './bo-tab-bar';
import { PwaService } from './pwa.service';

/** Coque du backoffice (SPEC 016) : navigation mobile ou desktop autour des pages protégées. */
@Component({
  selector: 'bo-shell',
  imports: [RouterOutlet, BoSidebar, BoTabBar],
  template: `
    @if (pwa.iosInstallHint()) {
      <aside
        class="mx-3 mt-3 rounded-xl border border-gold bg-white px-4 py-3 text-sm text-navy"
        aria-label="Installation sur iPhone ou iPad"
      >
        Sur iPhone ou iPad : Safari, puis « Ajouter à l’écran d’accueil ».
      </aside>
    }
    @if (pwa.installAvailable()) {
      <div
        role="status"
        class="mx-3 mt-3 flex items-center justify-between gap-3 rounded-xl border border-gold bg-white px-4 py-3 text-navy"
      >
        <span>Installer le backoffice</span>
        <button
          type="button"
          class="min-h-11 rounded-lg bg-navy px-4 font-semibold text-white"
          (click)="pwa.install()"
        >
          Installer
        </button>
      </div>
    }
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
  protected readonly pwa = inject(PwaService);

  /** Le lien d'évitement déplace seulement le focus. */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('content')?.focus();
  }
}
