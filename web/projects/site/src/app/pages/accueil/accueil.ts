import { Component, computed, effect, inject, input } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { TranslocoDirective } from '@jsverse/transloco';
import { AffichageAccroche } from '../../accroche/accroche.models';
import { Accroche } from '../../composants/accroche/accroche';
import { Langue } from '../../langue';

/**
 * Page d'accueil. L'accroche (SPEC 004) ouvre la page ; les autres sections arrivent avec les SPEC 005 à 009 et leur
 * assemblage avec la SPEC 008. Avec un jeton d'aperçu valide, la page montre la version de travail de l'accroche sous un
 * bandeau « Aperçu — non publié », et demande aux moteurs de recherche de ne pas l'indexer.
 */
@Component({
  selector: 'cjd-accueil',
  imports: [TranslocoDirective, Accroche],
  template: `
    <ng-container *transloco="let t">
      @if (accroche().apercu) {
        <div
          role="status"
          class="bg-or px-4 py-2 text-center text-sm font-bold text-nuit"
          id="bandeau-apercu"
        >
          {{ t('accroche.apercu') }}
        </div>
      }
      <!-- Tout le contenu est dans <main> (repère de la page, WCAG 1.3.1 / 2.4.1) ; le bandeau d'aperçu reste au-dessus. -->
      <main>
        <cjd-accroche [accroche]="accroche()" />
        <div class="mx-auto max-w-5xl px-4 py-16">
          <p class="text-sm font-semibold text-bleu">C.J.D.</p>
          <h2 class="mt-2 text-4xl font-extrabold text-nuit">Club des Jeunes de Dafort</h2>
          <p class="mt-4 text-gris">{{ t('accueil.chantier') }}</p>
          <a
            [href]="'/' + autre()"
            class="mt-8 inline-flex min-h-11 items-center rounded-xl bg-or px-5 font-bold text-nuit"
          >
            {{ t('nav.langueAutre') }}
          </a>
        </div>
      </main>
    </ng-container>
  `,
})
export class Accueil {
  private readonly meta = inject(Meta);

  /** Lié depuis le paramètre de route :lang (withComponentInputBinding). */
  readonly lang = input.required<Langue>();
  /** Lié depuis le résolveur de la route : chargée avant le rendu (HTML serveur complet). */
  readonly accroche = input.required<AffichageAccroche>();
  protected readonly autre = computed(() => (this.lang() === 'fr' ? 'ar' : 'fr'));

  constructor() {
    effect(() => {
      if (this.accroche().apercu) {
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
      } else {
        this.meta.removeTag('name="robots"');
      }
    });
  }
}
