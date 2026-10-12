import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { digitsOnly, groupNumber } from '../../settings/formats';
import { PublicValue } from '../../settings/settings.models';

/**
 * Numéro de don (Bankily, Masrvi) : texte groupé `XX XX XX XX` et bouton « Copier le numéro » (FR-014).
 * Ce n'est volontairement ni un lien d'appel ni un lien vers une application de paiement. Un numéro absent n'affiche
 * que son repère provisoire, sans bouton. Placé dans les pages par les SPEC 004 et 008.
 */
@Component({
  selector: 'cjd-donation-number',
  imports: [TranslocoDirective],
  template: `
    <span *transloco="let t" class="inline-flex flex-wrap items-center gap-3">
      @if (number(); as n) {
        <span class="text-lg font-bold text-navy" dir="ltr">{{ display() }}</span>
        <button
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center rounded-xl border border-field bg-white px-4 font-semibold text-navy"
          (click)="copy(n)"
        >
          {{ copied() ? t('donation.copiedButton') : t('donation.copy') }}
        </button>
        <span role="status" class="text-sm text-success empty:hidden">
          @if (copied()) {
            {{ t('donation.copied') }}
          }
        </span>
      } @else {
        <span class="text-lg font-bold text-warning" dir="ltr">{{ datum().placeholder }}</span>
      }
    </span>
  `,
})
export class DonationNumber {
  readonly datum = input.required<PublicValue>();
  readonly copied = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Les 8 chiffres, ou `null` quand le numéro n'est pas renseigné. */
  protected readonly number = computed(() => {
    const value = this.datum().value;
    return value ? digitsOnly(value) : null;
  });
  protected readonly display = computed(
    () => this.datum().display ?? groupNumber(this.number() ?? ''),
  );

  /** Copie les chiffres sans espaces ; ne s'exécute que dans le navigateur, sur un geste de l'utilisateur. */
  async copy(number: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(number);
      this.copied.set(true);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.copied.set(false); // presse-papiers refusé : le numéro reste affiché et sélectionnable
    }
  }
}
