import { Component, computed, input } from '@angular/core';

const SIZES: Record<number, string> = {
  32: 'size-8 text-xs',
  36: 'size-9 text-[13px]',
  44: 'size-11 text-[15px]',
};

/** Pastille ronde à initiales. Le nom complet est donné au lecteur d'écran (`role="img"`). */
@Component({
  selector: 'ui-avatar',
  template: `{{ initials() }}`,
  host: { role: 'img', '[attr.aria-label]': 'name()', '[class]': 'classes()' },
})
export class UiAvatar {
  readonly initials = input.required<string>();
  readonly name = input.required<string>();
  readonly size = input<32 | 36 | 44>(36);
  /** `gold` sur fond sombre ; `soft` (bleu pâle) sur fond clair. */
  readonly tone = input<'gold' | 'soft'>('gold');

  protected readonly classes = computed(
    () =>
      'inline-flex shrink-0 items-center justify-center rounded-full font-bold ' +
      SIZES[this.size()] +
      (this.tone() === 'gold' ? ' bg-gold text-navy' : ' bg-blue-soft text-blue'),
  );
}
