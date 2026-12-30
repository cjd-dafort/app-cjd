import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Barre de progression (BO-Rapports, « % du reçu dépensé ») : décrite par son `label` pour les lecteurs d'écran,
 * plafonnée visuellement à 100 % ; au-delà, elle passe en rouge (dépassement), toujours doublé d'un texte à côté.
 */
@Component({
  selector: 'ui-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="img"
      [attr.aria-label]="label()"
      class="overflow-hidden"
      [class]="large() ? 'h-2.5 rounded-[5px] bg-gauge' : 'h-2 rounded bg-neutral-bg'"
    >
      <div
        class="h-full rounded-[inherit]"
        [class.bg-navy]="value() <= 100 && !blue()"
        [class.bg-blue]="value() <= 100 && blue()"
        [class.bg-error]="value() > 100"
        [style.inline-size.%]="width()"
      ></div>
    </div>
  `,
})
export class UiProgressBar {
  /** Pourcentage entier, éventuellement supérieur à 100. */
  readonly value = input.required<number>();
  readonly label = input.required<string>();
  /** Grande jauge de la fiche d'une subvention : 10 px sur une piste sable (BO-*-Subvention). */
  readonly large = input(false);
  /** Barre bleue de la planche `BO-PC-Subvention`. */
  readonly blue = input(false);

  protected readonly width = computed(() => Math.max(0, Math.min(100, this.value())));
}
