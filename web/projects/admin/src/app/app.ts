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
    @if (barVisible()) {
      <header class="flex items-center gap-2 border-b border-line bg-white px-4">
        <span
          role="img"
          [attr.aria-label]="session.user()?.name"
          class="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white"
          >{{ session.user()?.initials }}</span
        >
        <nav aria-label="Mon compte" class="ms-auto flex items-center gap-1">
          <a
            routerLink="/password"
            class="flex min-h-11 items-center px-2 text-sm font-semibold text-blue"
          >
            Mon mot de passe
          </a>
          <button
            type="button"
            class="min-h-11 px-2 text-sm font-semibold text-navy"
            (click)="session.logout()"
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
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Pas de barre sur l'écran de connexion (il a son propre en-tête). */
  readonly barVisible = computed(() => !!this.session.user() && !this.url().startsWith('/login'));
}
