import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type UiMonthState = 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'EXEMPT' | 'NOT_OWED';

const STATES: Record<UiMonthState, { glyph: string; label: string; classes: string }> = {
  PAID: { glyph: '✓', label: 'Payé', classes: 'bg-success-bg text-success' },
  PARTIAL: {
    glyph: '½',
    label: 'Partiel',
    classes: 'border-[1.5px] border-warning-line bg-warning-bg text-warning',
  },
  DUE: { glyph: '!', label: 'Dû', classes: 'border-[1.5px] border-error bg-white text-error' },
  UPCOMING: { glyph: '·', label: 'À venir', classes: 'bg-sand text-muted' },
  EXEMPT: { glyph: '–', label: 'Exempté', classes: 'bg-neutral-bg text-gray' },
  NOT_OWED: { glyph: '/', label: 'Non concerné', classes: 'bg-neutral-bg text-muted' },
};

const SMALL: Partial<Record<UiMonthState, string>> = {
  PARTIAL: 'bg-warning-bg text-warning',
  DUE: 'bg-error-bg text-error',
};

export function monthStateLabel(state: UiMonthState): string {
  return STATES[state].label;
}

/**
 * Case d'un mois dans la grille des cotisations (BO-PC-Cotisations) : un signe et une couleur, doublés d'un libellé
 * accessible « oct. : Payé » (jamais la couleur seule). Sans `month`, sert de légende (libellé visible à côté).
 */
@Component({
  selector: 'ui-month-cell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    [class]="classes()"
    [attr.role]="month() ? 'img' : null"
    [attr.aria-label]="month() ? accessibleName() : null"
    [attr.aria-hidden]="month() ? null : 'true'"
    >{{ glyph() }}</span
  >`,
})
export class UiMonthCell {
  readonly state = input.required<UiMonthState>();
  /** Mois (« oct. ») ; absent pour la légende. */
  readonly month = input<string | null>(null);
  /** Précision ajoutée au libellé accessible : « reste 200 MRU ». */
  readonly detail = input<string | null>(null);
  readonly size = input<'sm' | 'md'>('md');

  protected readonly glyph = computed(() => STATES[this.state()].glyph);
  protected readonly label = computed(() => STATES[this.state()].label);
  protected readonly accessibleName = computed(
    () => `${this.month()} : ${this.label()}` + (this.detail() ? `, ${this.detail()}` : ''),
  );
  protected readonly classes = computed(
    () =>
      'flex items-center justify-center rounded-lg text-[13px] font-bold ' +
      (this.size() === 'sm'
        ? // Grille de la planche : fonds pleins, sans bordure.
          'size-[22px] ' + (SMALL[this.state()] ?? STATES[this.state()].classes)
        : 'mx-auto size-[30px] ' + STATES[this.state()].classes),
  );
}
