import { Component, computed, effect, inject, input } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { TranslocoDirective } from '@jsverse/transloco';
import { HeroDisplay } from '../../hero/hero.models';
import { Hero } from '../../components/hero/hero';
import { Findings } from '../../components/findings/findings';
import { Actions } from '../../components/actions/actions';
import { Audiences } from '../../components/team/audiences';
import { Partners } from '../../components/team/partners';
import { Team } from '../../components/team/team';
import { TEAM_EMPTY, TeamDisplay } from '../../team/team.models';
import { ACTIONS_EMPTY, ActionsDisplay } from '../../actions/actions.models';
import { FINDINGS_EMPTY, FindingsDisplay } from '../../findings/findings.models';
import { Language } from '../../language';

/**
 * Page d'accueil. L'accroche (SPEC 004) ouvre la page, le constat (SPEC 005) puis les actions (SPEC 006) la suivent ; les autres sections arrivent avec
 * les SPEC 006 à 009 et leur assemblage avec la SPEC 008. Avec un jeton d'aperçu valide, la page montre la version de
 * travail du bloc concerné sous un bandeau « Aperçu — non publié », et demande aux moteurs de ne pas l'indexer.
 */
@Component({
  selector: 'cjd-home',
  imports: [TranslocoDirective, Hero, Findings, Actions, Team, Partners, Audiences],
  template: `
    <ng-container *transloco="let t">
      @if (preview()) {
        <div
          role="status"
          class="bg-gold px-4 py-2 text-center text-sm font-bold text-navy"
          id="banner-preview"
        >
          {{ t('hero.preview') }}
        </div>
      }
      <!-- Tout le contenu est dans <main> (repère de la page, WCAG 1.3.1 / 2.4.1) ; le bandeau d'aperçu reste au-dessus. -->
      <main>
        <cjd-hero [hero]="hero()" />
        <cjd-findings [findings]="findings()" />
        <cjd-actions [actions]="actions()" [lang]="lang()" />
        <cjd-team [members]="team().members" />
        <cjd-audiences [audiences]="team().audiences" />
        <cjd-partners [partners]="team().partners" />
        <div class="mx-auto max-w-5xl px-4 py-16">
          <p class="text-sm font-semibold text-blue">C.J.D.</p>
          <h2 class="mt-2 text-4xl font-extrabold text-navy">Club des Jeunes de Dafort</h2>
          <p class="mt-4 text-gray">{{ t('home.construction') }}</p>
          <a
            [href]="'/' + other()"
            class="mt-8 inline-flex min-h-11 items-center rounded-xl bg-gold px-5 font-bold text-navy"
          >
            {{ t('nav.languageOther') }}
          </a>
        </div>
      </main>
    </ng-container>
  `,
})
export class Home {
  private readonly meta = inject(Meta);

  /** Lié depuis le paramètre de route :lang (withComponentInputBinding). */
  readonly lang = input.required<Language>();
  /** Lié depuis le résolveur de la route : chargée avant le rendu (HTML serveur complet). */
  readonly hero = input.required<HeroDisplay>();
  /** Lié depuis le résolveur de la route (SPEC 005) ; vide si absent. */
  readonly findings = input<FindingsDisplay>(FINDINGS_EMPTY);
  /** Lié depuis le résolveur de la route (SPEC 006) ; vide si absent. */
  readonly actions = input<ActionsDisplay>(ACTIONS_EMPTY);
  /** Lié depuis le résolveur de la route (SPEC 007) ; vide si absent. */
  readonly team = input<TeamDisplay>(TEAM_EMPTY);
  /** Vrai si l'un des blocs montre sa version de travail. */
  protected readonly preview = computed(
    () => this.hero().preview || this.findings().preview || this.actions().preview,
  );
  protected readonly other = computed(() => (this.lang() === 'fr' ? 'ar' : 'fr'));

  constructor() {
    effect(() => {
      if (this.preview()) {
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
      } else {
        this.meta.removeTag('name="robots"');
      }
    });
  }
}
