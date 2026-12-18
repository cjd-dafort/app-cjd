import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CARD_STATE_LABELS, CARD_STATE_TONES, CardState } from './cards.models';

const TONES = {
  success: 'bg-success-bg text-success',
  neutral: 'bg-neutral-bg text-neutral',
  warning: 'bg-warning-bg text-warning',
  error: 'bg-error-bg text-error',
} as const;

/** Pastille de l'état de la carte (liste et panneau, planches BO-Cartes). */
@Component({
  selector: 'bo-card-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[12.5px] font-medium whitespace-nowrap"
    [class]="classes()"
    >{{ label() }}</span
  >`,
})
export class CardStateBadge {
  readonly state = input.required<CardState>();
  protected readonly label = computed(() => CARD_STATE_LABELS[this.state()]);
  protected readonly classes = computed(() => TONES[CARD_STATE_TONES[this.state()]]);
}
