import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/**
 * Bascule oui / non (planches `BO-*-Bureau-Partenaire`) : une case native `role="switch"`, dessinée. L'écran l'enveloppe
 * dans un `<label>` (toute la ligne est alors tactile) et donne le nom et l'aide par `labelledBy` / `describedBy`.
 */
@Component({
  selector: 'ui-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `
    <input
      type="checkbox"
      role="switch"
      class="peer sr-only"
      [id]="inputId()"
      [checked]="checked()"
      [attr.aria-labelledby]="labelledBy()"
      [attr.aria-describedby]="describedBy()"
      (change)="toggle($event)"
    />
    <span
      aria-hidden="true"
      [class]="tone() === 'field' ? 'bg-field-line' : 'bg-gray'"
      class="flex h-7 w-12 rounded-full border-2 border-transparent p-px transition-colors peer-checked:justify-end peer-checked:bg-navy peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy motion-reduce:transition-none"
      ><span class="size-5.5 rounded-full border-2 border-transparent bg-white shadow"></span
    ></span>
  `,
})
export class UiSwitch {
  readonly inputId = input.required<string>();
  readonly checked = model(false);
  /** Piste éteinte : `field` pour les planches de la caisse (#8A8474). */
  readonly tone = input<'gray' | 'field'>('gray');
  readonly labelledBy = input<string | null>(null);
  readonly describedBy = input<string | null>(null);

  protected toggle(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
