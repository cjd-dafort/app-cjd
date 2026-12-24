import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiMoney } from '../money/money';
import { UiShareLine } from '../share-bars/share-bars';

/** Couleurs des parts, dans l'ordre de la maquette (Site-Transparence) ; au-delà, on recommence. */
const COLORS = ['bg-blue', 'bg-plum', 'bg-expense', 'bg-muted', 'bg-navy', 'bg-success'];

/**
 * Barre empilée des ressources et sa légende (Site-Transparence) : une barre résumée pour les lecteurs d'écran
 * (`role="img"`, « Ressources 2025-2026 : dons 54 %, … ») et une liste « couleur · libellé · montant · % » qui porte
 * toute l'information. Les parts suivent le sens de lecture (de droite à gauche en arabe).
 */
@Component({
  selector: 'ui-stacked-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiMoney],
  template: `
    <div
      role="img"
      [attr.aria-label]="summary()"
      class="flex h-4 gap-0.5 overflow-hidden rounded bg-white lg:h-[18px]"
    >
      @for (part of rows(); track part.label) {
        <span class="h-full" [class]="part.color" [style.inline-size.%]="part.width"></span>
      }
    </div>
    <ul class="mt-1">
      @for (part of rows(); track part.label) {
        <li
          class="flex min-h-9 items-center gap-2.5 border-t border-line-soft lg:min-h-11 lg:gap-3"
        >
          <span
            aria-hidden="true"
            class="size-3 shrink-0 rounded-[3px] lg:size-3.5"
            [class]="part.color"
          ></span>
          <span class="grow text-[15px] lg:text-base">{{ part.label }}</span>
          <span class="text-[15px] font-semibold tabular-nums lg:text-base"
            ><ui-money [value]="part.amount" [unit]="unit()"
          /></span>
          <span class="w-11 text-end text-[14px] text-gray tabular-nums lg:w-13 lg:text-[15px]"
            ><bdi dir="ltr">{{ part.percent }}</bdi></span
          >
        </li>
      }
    </ul>
  `,
})
export class UiStackedBar {
  readonly parts = input.required<readonly UiShareLine[]>();
  /** Début du résumé lu par les lecteurs d'écran (« Ressources 2025-2026 »). */
  readonly label = input.required<string>();
  /** Unité ajoutée aux montants de la légende (« MRU » sur ordinateur). */
  readonly unit = input('');
  /** Ponctuation du résumé, à donner dans la langue de la page (français par défaut). */
  readonly labelSeparator = input(' : ');
  readonly partSeparator = input(', ');

  protected readonly rows = computed(() => {
    const parts = this.parts();
    const total = parts.reduce((sum, p) => sum + Math.max(0, p.amount), 0);
    return parts.map((p, i) => ({
      label: p.label,
      color: COLORS[i % COLORS.length],
      width: total > 0 ? (Math.max(0, p.amount) / total) * 100 : 0,
      amount: p.amount,
      percent: p.percent === 0 && p.amount > 0 ? '< 1 %' : `${p.percent} %`,
    }));
  });

  protected readonly summary = computed(
    () =>
      this.label() +
      this.labelSeparator() +
      this.rows()
        .map((r) => `${r.label} ${r.percent}`)
        .join(this.partSeparator()),
  );
}
