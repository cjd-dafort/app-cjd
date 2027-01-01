import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

/** Une puce : sa valeur, son libellé et une précision facultative (ex. le solde d'un compte). */
export interface UiChoice {
  value: string;
  label: string;
  hint?: string | null;
  disabled?: boolean;
  /** Langue du libellé, s'il diffère de celle de l'écran. */
  lang?: string;
}

/**
 * Choix unique en puces (BO-Mobile-Operation : compte, catégorie, « Depuis » / « Vers ») : motif WAI-ARIA
 * `radiogroup`, puces d'au moins 44 px, tabindex itinérant, flèches selon le sens d'écriture, Début et Fin, Espace
 * pour choisir. Chaque puce a l'identifiant `idPrefix-valeur`. Variante `segmented` : colonnes égales sur une piste,
 * le choix en blanc ; `segmented-navy` : le choix en bleu nuit (BO-Mobile-Cotisations). Même comportement au clavier.
 */
@Component({
  selector: 'ui-choice-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div
      role="radiogroup"
      [attr.aria-labelledby]="labelledBy()"
      [attr.aria-invalid]="invalid() ? 'true' : null"
      [attr.aria-describedby]="describedBy()"
      [class]="
        segmented()
          ? 'grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-track p-1'
          : variant() === 'cards'
            ? 'flex flex-col gap-2'
            : 'flex flex-wrap gap-2'
      "
      (keydown)="key($event)"
    >
      @for (choice of choices(); track choice.value; let i = $index) {
        <button
          type="button"
          role="radio"
          [id]="idPrefix() + '-' + choice.value"
          [attr.aria-checked]="selected() === choice.value"
          [attr.aria-disabled]="choice.disabled ? 'true' : null"
          [attr.tabindex]="tabIndex(choice, i)"
          [class]="chipClass(choice)"
          (click)="pick(choice)"
        >
          @if (variant() === 'cards') {
            <span
              aria-hidden="true"
              class="mt-0.5 size-[18px] shrink-0 rounded-full border-2 border-navy"
              [class]="
                selected() === choice.value
                  ? 'bg-navy ring-[3px] ring-inset ring-white'
                  : 'bg-white'
              "
            ></span>
            <span class="flex flex-col gap-0.5">
              <span class="text-[15px] font-semibold text-ink">{{ choice.label }}</span>
              @if (choice.hint) {
                <span class="text-[13px] font-normal text-gray">{{ choice.hint }}</span>
              }
            </span>
          } @else {
            <span [attr.lang]="choice.lang ?? null">{{ choice.label }}</span>
            @if (choice.hint) {
              <span class="text-[12.5px] font-normal text-gray">{{ choice.hint }}</span>
            }
          }
        </button>
      }
    </div>
  `,
})
export class UiChoiceChips {
  readonly choices = input.required<readonly UiChoice[]>();
  /** Valeur choisie, ou `null` (liaison à double sens). */
  readonly selected = model<string | null>(null);
  /** Identifiant de l'élément qui nomme le groupe (son libellé visible). */
  readonly labelledBy = input.required<string>();
  readonly idPrefix = input.required<string>();
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);
  /** `chips` : puces à la ligne ; `segmented` et `segmented-navy` : sélecteur segmenté sur toute la largeur. */
  readonly variant = input<'chips' | 'segmented' | 'segmented-navy' | 'cards'>('chips');

  protected readonly segmented = computed(() => this.variant().startsWith('segmented'));

  protected chipClass(choice: UiChoice): string {
    const on = this.selected() === choice.value;
    if (this.variant() === 'segmented-navy') {
      return (
        'flex min-h-11 items-center justify-center rounded-[10px] px-2 text-sm ' +
        (on ? 'bg-navy font-semibold text-white' : 'text-navy') +
        (choice.disabled ? ' cursor-not-allowed opacity-50' : '')
      );
    }
    if (this.variant() === 'segmented') {
      return (
        'flex min-h-11 items-center justify-center rounded-[10px] px-2 text-sm ' +
        (on ? 'bg-white font-semibold text-navy shadow-sm' : 'font-medium text-neutral')
      );
    }
    if (this.variant() === 'cards') {
      // Carte radio pleine largeur (BO-*-Utilisateurs) : pastille, libellé, description.
      return (
        'flex w-full items-start gap-3 rounded-field border-[1.5px] px-3.5 py-3 text-start ' +
        (on
          ? 'border-navy bg-blue-soft shadow-[inset_0_0_0_1px_var(--color-navy)]'
          : 'border-line bg-white') +
        (choice.disabled ? ' opacity-50' : '')
      );
    }
    return (
      'flex min-h-11 flex-col items-start justify-center rounded-field border-[1.5px] px-3 py-1.5 text-start text-[15px] ' +
      (on
        ? 'border-navy bg-blue-soft font-semibold text-navy'
        : choice.disabled
          ? 'border-line bg-white text-gray'
          : 'border-line bg-white text-ink')
    );
  }

  protected tabIndex(choice: UiChoice, index: number): number {
    const selected = this.selected();
    const enabled = this.choices().filter((c) => !c.disabled);
    if (selected !== null && enabled.some((c) => c.value === selected)) {
      return choice.value === selected ? 0 : -1;
    }
    // Rien de choisi : la première puce disponible reçoit le focus au clavier.
    return enabled[0]?.value === choice.value && index >= 0 ? 0 : -1;
  }

  protected pick(choice: UiChoice): void {
    if (!choice.disabled) {
      this.selected.set(choice.value);
    }
  }

  protected key(event: KeyboardEvent): void {
    const enabled = this.choices().filter((c) => !c.disabled);
    if (enabled.length === 0) {
      return;
    }
    const current = Math.max(
      0,
      enabled.findIndex((c) => c.value === this.selected()),
    );
    const rtl =
      (event.target as HTMLElement | null)?.closest('[dir]')?.getAttribute('dir') === 'rtl';
    const next = (current + 1) % enabled.length;
    const previous = (current + enabled.length - 1) % enabled.length;
    const target = {
      ArrowRight: rtl ? previous : next,
      ArrowDown: next,
      ArrowLeft: rtl ? next : previous,
      ArrowUp: previous,
      Home: 0,
      End: enabled.length - 1,
    }[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    const value = enabled[target].value;
    this.selected.set(value);
    const root = (event.currentTarget as HTMLElement).ownerDocument;
    queueMicrotask(() => root.getElementById(`${this.idPrefix()}-${value}`)?.focus());
  }
}
