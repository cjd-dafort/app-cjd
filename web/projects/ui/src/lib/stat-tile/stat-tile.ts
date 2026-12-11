import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatMru } from '../amount/amount';

/** Pastille de couleur d'une série : recettes (bleu) ou dépenses (ocre). */
export type UiSeries = 'income' | 'expense';

/**
 * Tuile d'un chiffre clé (BO-Rapports) : libellé, pastille facultative, montant en chiffres tabulaires. `signed` affiche
 * le signe et colore le résultat (vert s'il est positif, rouge s'il est négatif) ; la couleur double le signe. L'unité
 * « MRU » n'apparaît que sur ordinateur, comme sur la maquette (au téléphone, la page dit « Montants en MRU »).
 */
@Component({
  selector: 'ui-stat-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="flex items-center gap-1.5 text-[13px] text-gray lg:text-[13.5px]">
      @if (series(); as s) {
        <span
          aria-hidden="true"
          class="inline-block size-[11px] shrink-0 rounded-[3px] lg:size-3"
          [class.bg-blue]="s === 'income'"
          [class.bg-expense]="s === 'expense'"
        ></span>
      }
      @if (wideLabel(); as wide) {
        <span class="lg:hidden">{{ label() }}</span
        ><span class="hidden lg:inline">{{ wide }}</span>
      } @else {
        {{ label() }}
      }
    </span>
    <span class="text-[19px] font-bold tabular-nums lg:text-2xl" [class]="tone()">
      <bdi dir="ltr">{{ text() }}</bdi>
      <span class="hidden text-[13px] font-medium text-gray lg:inline"> MRU</span>
    </span>
  `,
  host: {
    class:
      'flex min-w-0 flex-col gap-0.5 rounded-2xl border border-line bg-white px-3.5 py-3 lg:gap-1 lg:px-4 lg:py-3.5',
  },
})
export class UiStatTile {
  readonly label = input.required<string>();
  /** Libellé plus long affiché sur ordinateur (« Résultat de l'exercice »). */
  readonly wideLabel = input<string | null>(null);
  readonly value = input.required<number>();
  readonly series = input<UiSeries | null>(null);
  readonly signed = input(false);

  protected readonly text = computed(() => {
    const value = this.value();
    const sign = value < 0 ? '−' : this.signed() && value > 0 ? '+' : '';
    return sign + formatMru(value);
  });

  protected readonly tone = computed(() => {
    if (!this.signed()) {
      return 'text-ink';
    }
    return this.value() > 0 ? 'text-success' : this.value() < 0 ? 'text-error' : 'text-ink';
  });
}
