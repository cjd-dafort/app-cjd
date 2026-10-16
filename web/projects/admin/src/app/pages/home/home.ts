import { Component, OnDestroy, inject } from '@angular/core';
import { SessionService } from '../../auth/session.service';
import { BoPageHeader } from '../../layout/bo-page-header';

/**
 * Tableau de bord — squelette (écran réel : SPEC 011). La navigation est dans la coque (SPEC 016) ; l'écran porte
 * seulement le message d'accès refusé.
 */
@Component({
  selector: 'bo-home',
  imports: [BoPageHeader],
  template: `
    <bo-page-header title="Tableau de bord" />
    <main class="mx-auto max-w-md px-4 py-8 lg:mx-0 lg:px-8">
      @if (session.accessRefused(); as message) {
        <p
          role="alert"
          class="mb-4 rounded-field border border-warning bg-warning-bg p-3 text-warning"
        >
          {{ message }}
        </p>
      }
      <p class="text-gray">
        Squelette du backoffice. Les écrans arrivent avec les specs 005 à 011.
      </p>
    </main>
  `,
})
export class Home implements OnDestroy {
  readonly session = inject(SessionService);

  ngOnDestroy(): void {
    this.session.accessRefused.set(null);
  }
}
