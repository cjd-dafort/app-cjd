import { Component, computed, input } from '@angular/core';

const SIZES: Record<number, string> = {
  30: 'size-[30px] text-sm font-semibold', // BO-PC-Journal
  32: 'size-8 text-xs font-bold',
  34: 'size-[34px] text-sm font-semibold', // BO-Mobile-Journal
  36: 'size-9 text-[13px] font-bold',
  38: 'size-[38px] text-[13px] font-bold',
  40: 'size-10 text-[13px] font-bold',
  44: 'size-11 text-[15px] font-bold',
  48: 'size-12 text-[15px] font-bold',
};

export type AvatarTone = 'gold' | 'soft' | 'success' | 'warning' | 'error' | 'neutral' | 'yellow';

const TONES: Record<AvatarTone, string> = {
  gold: 'bg-gold text-navy',
  soft: 'bg-blue-soft text-blue',
  success: 'bg-success-bg text-success',
  warning: 'bg-warning-bg text-warning',
  error: 'bg-error-bg text-error',
  neutral: 'bg-neutral-bg text-neutral',
  /** Trésorier (BO-*-Utilisateurs). */
  yellow: 'bg-gold-soft text-gold-ink',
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
  readonly size = input<30 | 32 | 34 | 36 | 38 | 40 | 44 | 48>(36);
  /**
   * `gold` sur fond sombre ; `soft` (bleu pâle) sur fond clair ; `success`, `warning`, `error`, `neutral` reprennent
   * la couleur d'un statut (BO-Mobile-Cotisations), toujours doublée d'une pastille texte.
   */
  readonly tone = input<AvatarTone>('gold');

  protected readonly classes = computed(
    () =>
      'inline-flex shrink-0 items-center justify-center rounded-full ' +
      SIZES[this.size()] +
      ' ' +
      TONES[this.tone()],
  );
}
