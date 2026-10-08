import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { SessionService } from './auth/session.service';

/** Coque du backoffice : barre du compte (mot de passe, déconnexion) pour une personne connectée. */
@Component({
  selector: 'bo-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    @if (barreVisible()) {
      <header class="flex items-center gap-2 border-b border-bord bg-white px-4">
        <span
          role="img"
          [attr.aria-label]="session.utilisateur()?.nom"
          class="flex size-9 shrink-0 items-center justify-center rounded-full bg-nuit text-xs font-bold text-white"
          >{{ session.utilisateur()?.initiales }}</span
        >
        <nav aria-label="Mon compte" class="ms-auto flex items-center gap-1">
          <a routerLink="/mot-de-passe" class="flex min-h-11 items-center px-2 text-sm font-semibold text-bleu">
            Mon mot de passe
          </a>
          <button
            type="button"
            class="min-h-11 px-2 text-sm font-semibold text-nuit"
            (click)="session.deconnecter()"
          >
            Se déconnecter
          </button>
        </nav>
      </header>
    }
    <router-outlet />
  `,
})
export class App {
  readonly session = inject(SessionService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evenement) => evenement instanceof NavigationEnd),
      map((evenement) => evenement.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Pas de barre sur l'écran de connexion (il a son propre en-tête). */
  readonly barreVisible = computed(() => !!this.session.utilisateur() && !this.url().startsWith('/connexion'));
}
