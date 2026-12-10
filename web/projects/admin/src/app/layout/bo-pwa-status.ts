import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PwaService } from './pwa.service';

/**
 * États réseau et version du backoffice installable (SPEC 018). Posé à la racine : visible aussi sur la connexion,
 * puisque hors ligne la session ne peut pas être lue. Une seule pile collante (sticky), qui repousse le contenu au lieu de le masquer.
 */
@Component({
  selector: 'bo-pwa-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!pwa.online() || pwa.updateAvailable()) {
      <div class="sticky top-0 z-40">
        @if (!pwa.online()) {
          <div role="status" class="bg-navy px-4 py-3 text-center text-sm font-semibold text-white">
            Hors connexion — les données métier ne sont pas disponibles hors ligne.
          </div>
        }
        @if (pwa.updateAvailable()) {
          <div
            role="status"
            class="flex items-center justify-center gap-3 bg-gold px-4 py-3 text-navy"
          >
            <span>Une nouvelle version est disponible.</span>
            <button
              type="button"
              class="min-h-11 rounded-lg bg-navy px-4 font-semibold text-white"
              (click)="pwa.reloadForUpdate()"
            >
              Recharger
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class BoPwaStatus {
  protected readonly pwa = inject(PwaService);
}
