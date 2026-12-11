import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type UiDueStatus = 'UNKNOWN_AMOUNT' | 'EXEMPT' | 'UP_TO_DATE' | 'PARTIAL' | 'LATE';

const STATUSES: Record<UiDueStatus, { label: string; classes: string }> = {
  UNKNOWN_AMOUNT: { label: 'Montant à confirmer', classes: 'bg-warning-bg text-warning' },
  EXEMPT: { label: 'Exempté', classes: 'bg-neutral-bg text-neutral' },
  UP_TO_DATE: { label: 'À jour', classes: 'bg-success-bg text-success' },
  PARTIAL: { label: 'Partiel', classes: 'bg-warning-bg text-warning' },
  LATE: { label: 'En retard', classes: 'bg-error-bg text-error' },
};

export function dueStatusLabel(status: UiDueStatus): string {
  return STATUSES[status].label;
}

/**
 * Pastille de statut de cotisation (BO-Mobile-Cotisations, BO-PC-Cotisations, fiche d'un membre) : le texte dit le
 * statut, la couleur l'accompagne (jamais la couleur seule).
 */
@Component({
  selector: 'ui-due-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-medium whitespace-nowrap"
    [class]="classes()"
    >{{ label() }}</span
  >`,
})
export class UiDueStatusPill {
  readonly status = input.required<UiDueStatus>();

  protected readonly label = computed(() => STATUSES[this.status()].label);
  protected readonly classes = computed(() => STATUSES[this.status()].classes);
}
