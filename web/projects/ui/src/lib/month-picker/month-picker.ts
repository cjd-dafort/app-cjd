import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { UiMonthState } from '../month-cell/month-cell';

/** Un mois proposé : `label` court affiché, `name` en toutes lettres pour le lecteur d'écran. */
export interface UiPickableMonth {
  label: string;
  name: string;
  state: UiMonthState;
  /** Reste à payer, déjà mis en forme (mois « Partiel »). */
  remaining?: string | null;
  /** Mensualité affichée sous un mois dû ou payé d'avance (BO-PC-Encaissement). */
  amount?: string | null;
}

/**
 * Choix de plusieurs mois (BO-Mobile-Encaissement et BO-PC-Encaissement) : boutons à bascule `aria-pressed`, état écrit
 * sous le mois (jamais la couleur seule), cibles d'au moins 44 px. Un mois payé, exempté ou non concerné ne se choisit
 * pas. La grille suit la largeur disponible : 4 colonnes au téléphone, 12 quand la place le permet. Chaque bouton a
 * l'identifiant `idPrefix-rang`.
 */
@Component({
  selector: 'ui-month-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    <div
      role="group"
      [attr.aria-label]="label()"
      [attr.aria-describedby]="describedBy()"
      [class]="
        tiles()
          ? 'grid grid-cols-3 gap-2'
          : 'grid grid-cols-4 gap-1.5 @[420px]:grid-cols-6 @[640px]:grid-cols-12'
      "
    >
      @for (month of months(); track $index) {
        <button
          type="button"
          [id]="idPrefix() + '-' + $index"
          [disabled]="!pickable(month)"
          [attr.aria-pressed]="pickable(month) ? chosen($index) : null"
          [class]="classes(month, $index)"
          (click)="toggle($index)"
        >
          <span class="text-[14.5px] font-semibold">{{ shown(month.label) }}</span>
          <span class="text-[12px] leading-tight">{{ shown(stateText(month, $index)) }}</span>
          <span class="sr-only">({{ month.name }}{{ precision(month) }})</span>
        </button>
      }
    </div>
  `,
})
export class UiMonthPicker {
  readonly months = input.required<readonly UiPickableMonth[]>();
  /** Rangs choisis, dans l'ordre des mois (liaison à double sens). */
  readonly selected = model<readonly number[]>([]);
  /** Nom du groupe : « Mois de l'exercice 2026-2027 ». */
  readonly label = input.required<string>();
  readonly idPrefix = input('month');
  readonly describedBy = input<string | null>(null);
  /** Trois tuiles par ligne, texte à gauche et initiale en capitale (ordinateur). */
  readonly tiles = input(false);

  protected shown(text: string): string {
    return this.tiles() ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  protected chosen(index: number): boolean {
    return this.selected().includes(index);
  }

  protected pickable(month: UiPickableMonth): boolean {
    return month.state === 'DUE' || month.state === 'PARTIAL' || month.state === 'UPCOMING';
  }

  protected stateText(month: UiPickableMonth, index: number): string {
    switch (month.state) {
      case 'PAID':
        return 'payé';
      case 'PARTIAL':
        return month.remaining ? `reste ${month.remaining}` : 'partiel';
      case 'DUE':
        return month.amount ? `${month.amount} dus` : 'dû';
      case 'UPCOMING':
        if (!this.chosen(index)) {
          return 'à venir';
        }
        return month.amount ? `Avance ${month.amount}` : 'avance';
      case 'EXEMPT':
      case 'NOT_OWED':
        return 'non dû';
    }
  }

  /** Raison d'un mois « non dû », lue après le texte visible (qui reste dans le nom du bouton, WCAG 2.5.3). */
  protected precision(month: UiPickableMonth): string {
    return month.state === 'EXEMPT'
      ? ', exempté'
      : month.state === 'NOT_OWED'
        ? ', non concerné'
        : '';
  }

  protected classes(month: UiPickableMonth, index: number): string {
    return (
      'flex min-w-0 flex-col justify-center rounded-field border-[1.5px] ' +
      (this.tiles()
        ? 'min-h-[52px] items-start px-3 text-start '
        : 'min-h-14 items-center gap-0.5 px-0.5 py-1 text-center ') +
      (month.state === 'PAID'
        ? 'cursor-not-allowed border-success-bg bg-success-bg text-success'
        : !this.pickable(month)
          ? 'cursor-not-allowed border-neutral-bg bg-neutral-bg text-gray'
          : this.chosen(index)
            ? 'border-navy bg-navy text-white'
            : 'border-line bg-white text-ink')
    );
  }

  protected toggle(index: number): void {
    this.selected.set(
      this.chosen(index)
        ? this.selected().filter((i) => i !== index)
        : [...this.selected(), index].sort((a, b) => a - b),
    );
  }
}
