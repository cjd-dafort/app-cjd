import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Langue } from '../../langue';

/** Page d'accueil — squelette. Les sections arrivent avec la SPEC 008. */
@Component({
  selector: 'cjd-accueil',
  imports: [TranslocoDirective],
  template: `
    <main *transloco="let t" class="mx-auto max-w-5xl px-4 py-16">
      <p class="text-sm font-semibold text-bleu">C.J.D.</p>
      <h1 class="mt-2 text-4xl font-extrabold text-nuit">Club des Jeunes de Dafort</h1>
      <p class="mt-4 text-gris">{{ t('accueil.chantier') }}</p>
      <a
        [href]="'/' + autre()"
        class="mt-8 inline-flex min-h-11 items-center rounded-xl bg-or px-5 font-bold text-nuit"
      >
        {{ t('nav.langueAutre') }}
      </a>
    </main>
  `,
})
export class Accueil {
  /** Lié depuis le paramètre de route :lang (withComponentInputBinding). */
  readonly lang = input.required<Langue>();
  protected readonly autre = computed(() => (this.lang() === 'fr' ? 'ar' : 'fr'));
}
