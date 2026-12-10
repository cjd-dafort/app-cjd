import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PwaService } from './pwa.service';

/**
 * États réseau et version du backoffice installable (SPEC 018). Posé à la racine : visible aussi sur la connexion,
 * puisque hors ligne la session ne peut pas être lue.
 *
 * - La région `role="status"` existe toujours (vide quand tout va bien) : un lecteur d'écran n'annonce pas de façon
 *   fiable une région live qui apparaît déjà remplie (WCAG 4.1.3). Le bouton « Recharger » reste hors de la région.
 * - Les bannières sont dans le flux, en haut de page, et non collantes : elles ne masquent ni un champ qui reçoit le
 *   focus ni le haut du menu latéral (WCAG 2.4.11).
 */
@Component({
  selector: 'bo-pwa-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status">
      @if (!pwa.online()) {
        <p class="bg-navy px-4 py-3 text-center text-sm font-semibold text-white">
          Hors connexion — les données métier ne sont pas disponibles hors ligne.
        </p>
      }
      @if (pwa.updateAvailable()) {
        <p class="bg-gold px-4 pt-3 text-center text-navy">Une nouvelle version est disponible.</p>
      }
    </div>
    @if (pwa.updateAvailable()) {
      <div class="flex flex-wrap justify-center bg-gold px-4 pt-2 pb-3">
        <button
          type="button"
          class="min-h-11 rounded-lg bg-navy px-4 font-semibold text-white"
          (click)="pwa.reloadForUpdate()"
        >
          Recharger
        </button>
      </div>
    }
  `,
})
export class BoPwaStatus {
  protected readonly pwa = inject(PwaService);
}
