import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** États d'une opération de caisse (SPEC 013) ; repris par les cotisations et les rapports (SPEC 014, 015). */
export type UiStatus = 'PENDING' | 'VALIDATED' | 'REJECTED' | 'CANCELLED';

const STATUSES: Record<UiStatus, { label: string; classes: string }> = {
  PENDING: { label: 'À valider', classes: 'bg-warning-bg text-warning' },
  VALIDATED: { label: 'Validée', classes: 'bg-success-bg text-success' },
  REJECTED: { label: 'Rejetée', classes: 'bg-error-bg text-error' },
  CANCELLED: { label: 'Annulée', classes: 'bg-line text-ink' },
};

/** Libellé français d'un état (aussi utilisé par les filtres). */
export function statusLabel(status: UiStatus): string {
  return STATUSES[status].label;
}

/**
 * Pastille d'état (BO-PC-Caisse, BO-Mobile-Validation) : le texte dit l'état, la couleur l'accompagne. Contrastes
 * des paires de jetons ≥ 4,5:1.
 */
@Component({
  selector: 'ui-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="truncate">{{ label() }}</span>`,
  host: { '[class]': 'classes()' },
})
export class UiStatusPill {
  readonly status = input.required<UiStatus>();
  /** Libellé à la place du libellé par défaut (ex. « Contre-passation »). */
  readonly text = input<string | null>(null);

  /** Gris : « Enregistrée », sans décision d'un administrateur (BO-PC-Caisse). */
  readonly neutral = input(false);

  protected readonly label = computed(() => this.text() ?? STATUSES[this.status()].label);
  protected readonly classes = computed(
    () =>
      'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[12.5px] font-medium ' +
      (this.neutral() ? 'bg-line-soft text-gray' : STATUSES[this.status()].classes),
  );
}
