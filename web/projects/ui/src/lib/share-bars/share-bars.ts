import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiMoney } from '../money/money';
import { UiSeries } from '../stat-tile/stat-tile';

export interface UiShareLine {
  label: string;
  amount: number;
  /** Pourcentage entier (plus fort reste, somme 100). */
  percent: number;
}

/**
 * Répartition par catégorie (BO-Rapports, Site-Transparence) : « libellé · montant · % » et une barre proportionnelle à
 * la plus grande ligne, ou à la part du total sur une piste (`track`, BO-PC-Transparence). La barre est décorative : le texte porte toute l'information. Une part non nulle arrondie à 0
 * s'affiche « < 1 % ».
 */
@Component({
  selector: 'ui-share-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiMoney],
  template: `
    <ul class="flex flex-col gap-1">
      @for (line of rows(); track line.label) {
        <li class="flex flex-col gap-[5px] py-1">
          <span class="flex justify-between gap-2.5 text-[14px] lg:text-[14px]">
            <span class="min-w-0 text-neutral">{{ line.label }}</span>
            <span class="whitespace-nowrap tabular-nums" [class.font-semibold]="!track()">
              <ui-money [value]="line.amount" [unit]="unit()" />
              <span class="font-normal text-gray">
                · <bdi dir="ltr">{{ line.percent }}</bdi></span
              >
            </span>
          </span>
          <span
            aria-hidden="true"
            class="block"
            [class]="track() ? 'overflow-hidden rounded-[5px] bg-share-track' : ''"
          >
            <span
              data-bar
              class="block h-2.5"
              [class]="track() ? 'rounded-[5px]' : 'rounded-e'"
              [class.bg-blue]="series() === 'income'"
              [class.bg-expense]="series() === 'expense'"
              [class.bg-navy]="series() === 'navy'"
              [style.inline-size.%]="line.width"
            ></span>
          </span>
        </li>
      } @empty {
        <li class="py-1 text-[14px] text-gray">{{ empty() }}</li>
      }
    </ul>
  `,
})
export class UiShareBars {
  readonly lines = input.required<readonly UiShareLine[]>();
  /** Couleur des barres : recettes (bleu), dépenses (ocre) ou bleu nuit (Site-Transparence). */
  readonly series = input<UiSeries | 'navy'>('income');
  readonly empty = input('Aucun montant sur cette période.');
  /** Unité ajoutée au montant (« MRU » sur le site, rien au backoffice où la page le précise). */
  readonly unit = input('');
  /** Barres en part du total, sur une piste, montants en graisse normale. */
  readonly track = input(false);

  protected readonly rows = computed(() => {
    const lines = this.lines();
    const amounts = lines.map((l) => l.amount);
    const full = this.track() ? amounts.reduce((a, b) => a + b, 0) : Math.max(0, ...amounts);
    return lines.map((l) => ({
      label: l.label,
      amount: l.amount,
      percent: l.percent === 0 && l.amount > 0 ? '< 1 %' : `${l.percent} %`,
      width: full > 0 ? Math.max(0.5, (l.amount / full) * 100) : 0,
    }));
  });
}
