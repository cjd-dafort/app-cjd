import { Component, OnDestroy, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { SettingsService } from '../settings/settings.service';

/**
 * Tableau de bord — squelette (écran réel : SPEC 011). Il porte pour l'instant le message d'accès refusé et l'entrée
 * « Paramètres », visible seulement pour un administrateur.
 */
@Component({
  selector: 'bo-home',
  imports: [RouterLink],
  template: `
    <main class="mx-auto max-w-md px-4 py-10">
      <p class="text-sm font-semibold text-blue">Backoffice C.J.D.</p>
      <h1 class="mt-2 text-2xl font-extrabold text-navy">Bonjour</h1>
      @if (session.accessRefused(); as message) {
        <p
          role="alert"
          class="mt-4 rounded-field border border-warning bg-warning-bg p-3 text-warning"
        >
          {{ message }}
        </p>
      }
      <p class="mt-2 text-gray">
        Squelette du backoffice. Les écrans arrivent avec les specs 001 à 011.
      </p>
      @if (session.isAdmin()) {
        <nav aria-label="Administration" class="mt-6 flex flex-col gap-2">
          <a
            routerLink="/home-page"
            class="flex min-h-12 items-center rounded-field border border-line bg-white px-4 font-semibold text-navy"
          >
            Page d’accueil
          </a>
          <a
            routerLink="/settings"
            class="flex min-h-12 items-center rounded-field border border-line bg-white px-4 font-semibold text-navy"
          >
            Paramètres du site
            @if (badge(); as text) {
              <span
                id="badge-a-complete"
                class="ms-auto rounded-full bg-warning-bg px-3 py-1 text-sm font-semibold text-warning"
                >{{ text }}</span
              >
            }
          </a>
          <a
            routerLink="/settings/users"
            class="flex min-h-12 items-center rounded-field border border-line bg-white px-4 font-semibold text-navy"
          >
            Paramètres · Utilisateurs
          </a>
        </nav>
      }
    </main>
  `,
})
export class Home implements OnDestroy {
  readonly session = inject(SessionService);
  private readonly settings = inject(SettingsService);

  /** « N champs à compléter » à côté des paramètres (administrateur seulement ; le tableau de bord réel : SPEC 011). */
  readonly badge = computed(() => {
    const n = this.settings.fieldsToComplete();
    return n === null || n === 0
      ? null
      : n === 1
        ? '1 champ à compléter'
        : `${n} champs à compléter`;
  });

  constructor() {
    effect(() => {
      if (this.session.isAdmin()) {
        void this.settings.summary();
      }
    });
  }

  ngOnDestroy(): void {
    this.session.accessRefused.set(null);
  }
}
