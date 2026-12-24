import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatMru } from '../amount/amount';

/**
 * Montant suivi de sa devise traduite (« 588 000 MRU », « 588 000 أوقية »). Seul le nombre est isolé de gauche à droite :
 * la devise le suit dans le sens de lecture de la page, donc à sa gauche en arabe (SPEC 008.1). Pour les montants signés
 * du backoffice, voir `ui-amount`.
 */
@Component({
  selector: 'ui-money',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'whitespace-nowrap' },
  // Sans retour à la ligne dans le gabarit : une espace s'ajouterait à l'espace insécable.
  // prettier-ignore
  template: `<bdi dir="ltr">{{ number() }}</bdi>@if (unit()) {&nbsp;<span>{{ unit() }}</span>}`,
})
export class UiMoney {
  readonly value = input.required<number>();
  /** Devise déjà traduite ; vide : le nombre seul. */
  readonly unit = input('');

  protected readonly number = computed(() => formatMru(this.value()));
}
