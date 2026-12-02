import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Sens d'un montant : signé (recette +, dépense −), transfert (« ↔ », neutre) ou brut (sans signe). */
export type UiAmountKind = 'signed' | 'transfer' | 'plain';

const GROUPING = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** « 12 500 » : entier groupé à la française (espace fine insécable), sans signe. */
export function formatMru(value: number): string {
  return GROUPING.format(Math.abs(Math.trunc(value)));
}

/**
 * Montant en MRU entiers (SPEC 013, ADR-0007) : « +12 500 MRU », « −8 500 MRU », « ↔ 20 000 MRU ». Chiffres
 * tabulaires ; la couleur double le signe (vert pour une entrée), elle ne porte jamais seule le sens. Le montant est
 * isolé (`dir="ltr"`) pour rester lisible dans une page en arabe.
 */
@Component({
  selector: 'ui-amount',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<bdi dir="ltr" class="whitespace-nowrap tabular-nums">{{ text() }}</bdi>`,
  host: { '[class]': 'classes()' },
})
export class UiAmount {
  readonly value = input.required<number>();
  readonly kind = input<UiAmountKind>('signed');
  /** Affiche l'unité « MRU » après le nombre. */
  readonly unit = input(true);

  protected readonly text = computed(() => {
    const value = this.value();
    const number = formatMru(value);
    const sign =
      this.kind() === 'transfer'
        ? '↔ '
        : this.kind() === 'plain'
          ? value < 0
            ? '−'
            : ''
          : value < 0
            ? '−'
            : '+';
    return sign + number + (this.unit() ? ' MRU' : '');
  });

  protected readonly classes = computed(() => {
    if (this.kind() === 'transfer') {
      return 'text-gray';
    }
    if (this.kind() === 'plain') {
      return this.value() < 0 ? 'text-error' : '';
    }
    return this.value() > 0 ? 'text-success' : 'text-ink';
  });
}
