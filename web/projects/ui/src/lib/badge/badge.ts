import { Component, computed, input } from '@angular/core';

export type UiBadgeTone =
  'gold' | 'error' | 'warning' | 'success' | 'neutral' | 'info' | 'error-soft';

const TONES: Record<UiBadgeTone, string> = {
  gold: 'bg-gold text-navy',
  error: 'bg-error text-white',
  warning: 'bg-warning-bg text-warning',
  success: 'bg-success-bg text-success',
  neutral: 'bg-neutral-bg text-neutral', // « Brouillon », « Exempté » (BO-Mobile-Actions, BO-Mobile-Cotisations)
  info: 'bg-blue-soft text-blue', // « Programmé » (BO-PC-Actualites)
  'error-soft': 'bg-error-bg text-error', // domaine « Cartes » (BO-PC-Journal)
};

/**
 * Pastille : compteur rond (`shape="count"`, ex. messages à lire) ou étiquette d'état (`shape="pill"`, ex. « 2 à
 * compléter »). Le contenu est projeté ; la couleur ne porte jamais seule le sens (le texte dit l'état).
 */
@Component({
  selector: 'ui-badge',
  template: `<ng-content />`,
  host: { '[class]': 'classes()' },
})
export class UiBadge {
  readonly tone = input<UiBadgeTone>('neutral');
  readonly shape = input<'count' | 'pill'>('pill');
  readonly size = input<'sm' | 'md'>('md');

  protected readonly classes = computed(() => {
    const base = 'inline-flex items-center justify-center whitespace-nowrap shrink-0 font-bold ';
    const form =
      this.shape() === 'count'
        ? this.size() === 'sm'
          ? 'min-w-[18px] h-[18px] px-[5px] rounded-full text-[11px] '
          : 'min-w-[22px] h-[22px] px-[7px] rounded-full text-xs '
        : 'px-2 py-0.5 rounded-full text-[12.5px] font-medium ';
    return base + form + TONES[this.tone()];
  });
}
