import { Component, computed, effect, inject, input } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { TranslocoDirective } from '@jsverse/transloco';
import { About } from '../../components/about/about';
import { Actions } from '../../components/actions/actions';
import { News } from '../../components/news/news';
import { NewsCard } from '../../news/news.models';
import { Contact } from '../../components/contact/contact';
import { Findings } from '../../components/findings/findings';
import { PreviewBanner } from '../../components/preview-banner/preview-banner';
import { Hero } from '../../components/hero/hero';
import { Maintenance } from '../../components/maintenance/maintenance';
import { Partners } from '../../components/team/partners';
import { SiteFooter } from '../../components/site-footer/site-footer';
import { SiteHeader } from '../../components/site-header/site-header';
import { Support } from '../../components/support/support';
import { Team } from '../../components/team/team';
import { ABOUT_EMPTY, AboutDisplay } from '../../about/about.models';
import { ACTIONS_EMPTY, ActionsDisplay } from '../../actions/actions.models';
import { FINDINGS_EMPTY, FindingsDisplay } from '../../findings/findings.models';
import { HeroDisplay } from '../../hero/hero.models';
import { Language } from '../../language';
import { SeoService } from '../../seo/seo.service';
import { linkWhatsApp } from '../../settings/formats';
import { PublicSettings, SETTINGS_EMPTY, valueOf } from '../../settings/settings.models';
import { ApiHealth } from '../../shared/api-health';
import { knownWhatsApp } from '../../shared/last-known.interceptor';
import { TEAM_EMPTY, TeamDisplay } from '../../team/team.models';
import { footerSections, navSections } from './nav-sections';
import { PublicTransparency } from '../../transparency/transparency.models';
import { TransparencySection } from '../../transparency/transparency-section';

/**
 * Page d'accueil assemblée (SPEC 008, FR-002). Ordre : en-tête, accroche (004), constat (005), actions (006), actualités (010), qui
 * sommes-nous, équipe (007), nous soutenir (dons, publics), partenaires (007), contact, pied de page. Chaque bloc arrive
 * par le résolveur de la route (HTML serveur complet) ; une donnée absente est un repère, jamais une valeur inventée.
 * Avec un jeton d'aperçu valide, un bloc montre sa version de travail sous un bandeau « Aperçu — non publié », et la
 * page demande aux moteurs de ne pas l'indexer. Si l'API est injoignable sans version en mémoire, la page de
 * maintenance prend la place (FR-014).
 */
@Component({
  selector: 'cjd-home',
  host: {
    '[style.--cjd-preview-offset]': "preview() ? '3.25rem' : null",
    '[style.padding-top]': "preview() ? '3.25rem' : null",
  },
  imports: [
    TranslocoDirective,
    SiteHeader,
    SiteFooter,
    Hero,
    PreviewBanner,
    Findings,
    Actions,
    News,
    About,
    Team,
    Support,
    TransparencySection,
    Partners,
    Contact,
    Maintenance,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (maintenance()) {
        <cjd-maintenance [whatsapp]="maintenanceWhatsapp()" />
      } @else {
        <span id="top"></span>
        <cjd-site-header [lang]="lang()" [sections]="sections()" [logo]="logo()" />
        @if (preview()) {
          <cjd-preview-banner />
        }
        <!-- Tout le contenu est dans <main> (repère de la page, WCAG 1.3.1 / 2.4.1) ; le pied de page reste en dehors. -->
        <main id="main" tabindex="-1" class="outline-none">
          <cjd-hero [hero]="hero()" />
          <cjd-findings [findings]="findings()" />
          <cjd-actions [actions]="actions()" [lang]="lang()" />
          <cjd-news [news]="news()" [lang]="lang()" />
          <cjd-about [about]="about()" [settings]="settings()" [lang]="lang()" />
          <cjd-team [members]="team().members" />
          <cjd-support [settings]="settings()" [audiences]="team().audiences" />
          @if (transparency(); as data) {
            <cjd-transparency [data]="data" [lang]="lang()" />
          }
          <cjd-partners [partners]="team().partners" />
          <cjd-contact [settings]="settings()" [lang]="lang()" />
        </main>
        <cjd-site-footer
          [settings]="settings()"
          [sections]="footer()"
          [whatsappMessage]="t('contact.whatsappMessage')"
        />
      }
    </ng-container>
  `,
})
export class Home {
  private readonly meta = inject(Meta);
  private readonly seo = inject(SeoService);
  private readonly health = inject(ApiHealth);

  /** Lié depuis le paramètre de route :lang (withComponentInputBinding). */
  readonly lang = input.required<Language>();
  /** Lié depuis le résolveur de la route : chargée avant le rendu (HTML serveur complet). */
  readonly hero = input.required<HeroDisplay>();
  /** Lié depuis le résolveur de la route (SPEC 005) ; vide si absent. */
  readonly findings = input<FindingsDisplay>(FINDINGS_EMPTY);
  /** Lié depuis le résolveur de la route (SPEC 006) ; vide si absent. */
  readonly actions = input<ActionsDisplay>(ACTIONS_EMPTY);
  /** Lié depuis le résolveur de la route (SPEC 010) : les 3 dernières actualités ; vide, la section est masquée. */
  readonly news = input<NewsCard[]>([]);
  /** Lié depuis le résolveur de la route (SPEC 007) ; vide si absent. */
  readonly team = input<TeamDisplay>(TEAM_EMPTY);
  /** Paramètres publics (SPEC 002) : dons, contact, fiche, pied de page ; vides si l'API est injoignable. */
  readonly settings = input<PublicSettings>(SETTINGS_EMPTY);
  /** « Qui sommes-nous » (SPEC 008) ; vide si absent. */
  readonly about = input<AboutDisplay>(ABOUT_EMPTY);
  /** Un bilan est-il publié ? (SPEC 015) : « Transparence » n'apparaît qu'alors. */
  readonly transparency = input<PublicTransparency | null>(null);

  /** Vrai uniquement quand ni l'accroche ni les paramètres n'ont pu être lus et qu'aucune version n'est en mémoire. */
  protected readonly maintenance = computed(() => this.health.unavailable());
  protected readonly sections = computed(() => navSections(!!this.transparency()));
  protected readonly footer = computed(() => footerSections());
  protected readonly logo = computed(() => valueOf(this.settings(), 'logo'));
  /** Le numéro est le même dans les deux langues : celui mémorisé par une page de l'autre langue convient. */
  protected readonly maintenanceWhatsapp = computed(() =>
    linkWhatsApp(knownWhatsApp(this.lang()) ?? knownWhatsApp(this.lang() === 'ar' ? 'fr' : 'ar')),
  );
  /** Vrai si l'un des blocs montre sa version de travail. */
  protected readonly preview = computed(
    () =>
      this.hero().preview ||
      this.findings().preview ||
      this.actions().preview ||
      !!this.transparency()?.preview,
  );

  constructor() {
    effect(() => {
      if (this.preview()) {
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
      } else {
        this.meta.removeTag('name="robots"');
      }
    });
    effect(() => this.seo.apply(this.lang(), this.hero(), this.settings()));
  }
}
