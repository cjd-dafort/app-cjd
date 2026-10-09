import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { chiffresSeuls, grouperNumero } from '../../parametres/formats';
import { ValeurPublique } from '../../parametres/parametres.models';

/**
 * Numéro de don (Bankily, Masrvi) : texte groupé `XX XX XX XX` et bouton « Copier le numéro » (FR-014).
 * Ce n'est volontairement ni un lien d'appel ni un lien vers une application de paiement. Un numéro absent n'affiche
 * que son repère provisoire, sans bouton. Placé dans les pages par les SPEC 004 et 008.
 */
@Component({
  selector: 'cjd-numero-don',
  imports: [TranslocoDirective],
  template: `
    <span *transloco="let t" class="inline-flex flex-wrap items-center gap-3">
      @if (numero(); as n) {
        <span class="text-lg font-bold text-nuit" dir="ltr">{{ affichage() }}</span>
        <button
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center rounded-xl border border-champ bg-white px-4 font-semibold text-nuit"
          (click)="copier(n)"
        >
          {{ t('don.copier') }}
        </button>
        <span role="status" class="text-sm text-ok empty:hidden">
          @if (copie()) {
            {{ t('don.copie') }}
          }
        </span>
      } @else {
        <span class="text-lg font-bold text-alerte" dir="ltr">{{ donnee().repere }}</span>
      }
    </span>
  `,
})
export class NumeroDon {
  readonly donnee = input.required<ValeurPublique>();
  readonly copie = signal(false);
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.minuteur));
  }

  /** Les 8 chiffres, ou `null` quand le numéro n'est pas renseigné. */
  protected readonly numero = computed(() => {
    const valeur = this.donnee().valeur;
    return valeur ? chiffresSeuls(valeur) : null;
  });
  protected readonly affichage = computed(
    () => this.donnee().affichage ?? grouperNumero(this.numero() ?? ''),
  );

  /** Copie les chiffres sans espaces ; ne s'exécute que dans le navigateur, sur un geste de l'utilisateur. */
  async copier(numero: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(numero);
      this.copie.set(true);
      clearTimeout(this.minuteur);
      this.minuteur = setTimeout(() => this.copie.set(false), 3000);
    } catch {
      this.copie.set(false); // presse-papiers refusé : le numéro reste affiché et sélectionnable
    }
  }
}
