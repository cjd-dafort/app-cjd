import { Component, OnDestroy, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { ParametresService } from '../parametres/parametres.service';

/**
 * Tableau de bord — squelette (écran réel : SPEC 011). Il porte pour l'instant le message d'accès refusé et l'entrée
 * « Paramètres », visible seulement pour un administrateur.
 */
@Component({
  selector: 'bo-accueil',
  imports: [RouterLink],
  template: `
    <main class="mx-auto max-w-md px-4 py-10">
      <p class="text-sm font-semibold text-bleu">Backoffice C.J.D.</p>
      <h1 class="mt-2 text-2xl font-extrabold text-nuit">Bonjour</h1>
      @if (session.accesRefuse(); as message) {
        <p
          role="alert"
          class="mt-4 rounded-champ border border-alerte bg-alerte-fond p-3 text-alerte"
        >
          {{ message }}
        </p>
      }
      <p class="mt-2 text-gris">
        Squelette du backoffice. Les écrans arrivent avec les specs 001 à 011.
      </p>
      @if (session.estAdministrateur()) {
        <nav aria-label="Administration" class="mt-6 flex flex-col gap-2">
          <a
            routerLink="/page-accueil"
            class="flex min-h-12 items-center rounded-champ border border-bord bg-white px-4 font-semibold text-nuit"
          >
            Page d’accueil
          </a>
          <a
            routerLink="/parametres"
            class="flex min-h-12 items-center rounded-champ border border-bord bg-white px-4 font-semibold text-nuit"
          >
            Paramètres du site
            @if (badge(); as texte) {
              <span
                id="badge-a-completer"
                class="ms-auto rounded-full bg-alerte-fond px-3 py-1 text-sm font-semibold text-alerte"
                >{{ texte }}</span
              >
            }
          </a>
          <a
            routerLink="/parametres/utilisateurs"
            class="flex min-h-12 items-center rounded-champ border border-bord bg-white px-4 font-semibold text-nuit"
          >
            Paramètres · Utilisateurs
          </a>
        </nav>
      }
    </main>
  `,
})
export class Accueil implements OnDestroy {
  readonly session = inject(SessionService);
  private readonly parametres = inject(ParametresService);

  /** « N champs à compléter » à côté des paramètres (administrateur seulement ; le tableau de bord réel : SPEC 011). */
  readonly badge = computed(() => {
    const n = this.parametres.champsACompleter();
    return n === null || n === 0
      ? null
      : n === 1
        ? '1 champ à compléter'
        : `${n} champs à compléter`;
  });

  constructor() {
    effect(() => {
      if (this.session.estAdministrateur()) {
        void this.parametres.resume();
      }
    });
  }

  ngOnDestroy(): void {
    this.session.accesRefuse.set(null);
  }
}
