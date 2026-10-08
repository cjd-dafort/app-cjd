import { Component, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../auth/session.service';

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
        <p role="alert" class="mt-4 rounded-champ border border-alerte bg-alerte-fond p-3 text-alerte">
          {{ message }}
        </p>
      }
      <p class="mt-2 text-gris">
        Squelette du backoffice. Les écrans arrivent avec les specs 001 à 011.
      </p>
      @if (session.estAdministrateur()) {
        <nav aria-label="Administration" class="mt-6">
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

  ngOnDestroy(): void {
    this.session.accesRefuse.set(null);
  }
}
