import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, input } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SiteFooter } from '../components/site-footer/site-footer';
import { SiteHeader } from '../components/site-header/site-header';
import { Language } from '../language';
import { footerSections, navSections } from '../pages/home/nav-sections';
import { NotFound } from '../pages/not-found/not-found';
import { SeoService } from '../seo/seo.service';
import { PublicSettings, SETTINGS_EMPTY, valueOf } from '../settings/settings.models';
import { PublicTransparency } from './transparency.models';
import { TransparencySection } from './transparency-section';

/**
 * Page « Transparence » (`/:lang/transparence`, SPEC 015 FR-009) : la synthèse seule, version imprimable publique
 * (« Bilan complet (PDF) » : le navigateur l'imprime ou l'enregistre en PDF). Sans synthèse dans la langue : page
 * introuvable avec un vrai code 404. En aperçu : bandeau et `noindex`.
 */
@Component({
  selector: 'cjd-transparency-page',
  imports: [TranslocoDirective, SiteHeader, SiteFooter, TransparencySection, NotFound],
  template: `
    @if (transparency(); as data) {
      <ng-container *transloco="let t">
        <span id="top"></span>
        <div class="print:hidden">
          <cjd-site-header
            [lang]="lang()"
            [sections]="sections"
            [logo]="logo()"
            [home]="home()"
            [otherPath]="otherPath()"
          />
        </div>
        @if (data.preview) {
          <div
            role="status"
            id="banner-preview"
            class="bg-gold px-4 py-2 text-center text-sm font-bold text-navy"
          >
            {{ t('hero.preview') }}
          </div>
        }
        <main id="main" tabindex="-1" class="outline-none">
          <cjd-transparency [data]="data" [lang]="lang()" [level]="1" (print)="print()" />
        </main>
        <div class="print:hidden">
          <cjd-site-footer
            [settings]="settings()"
            [sections]="footer"
            [home]="home()"
            [whatsappMessage]="t('contact.whatsappMessage')"
          />
        </div>
      </ng-container>
    } @else {
      <cjd-not-found [settings]="settings()" />
    }
  `,
})
export class TransparencyPage {
  private readonly seo = inject(SeoService);
  private readonly meta = inject(Meta);
  private readonly transloco = inject(TranslocoService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly lang = input.required<Language>();
  /** Lié depuis le résolveur : `null` sans synthèse publiée dans la langue. */
  readonly transparency = input<PublicTransparency | null>(null);
  readonly settings = input<PublicSettings>(SETTINGS_EMPTY);

  protected readonly sections = navSections(false);
  protected readonly footer = footerSections();
  protected readonly home = computed(() => `/${this.lang()}`);
  protected readonly logo = computed(() => valueOf(this.settings(), 'logo'));
  /** Le sélecteur de langue ne mène à la page que si la synthèse existe dans l'autre langue. */
  protected readonly otherPath = computed(() => {
    const other = this.lang() === 'fr' ? 'ar' : 'fr';
    return this.transparency()?.languages.includes(other) ? '/transparence' : '';
  });

  constructor() {
    effect(() => {
      const data = this.transparency();
      if (data) {
        this.seo.applyTransparency(
          this.lang(),
          data,
          this.settings(),
          this.transloco.translate('transparency.pageTitle', { label: data.label }, this.lang()),
        );
        if (data.preview) {
          this.meta.updateTag({ name: 'robots', content: 'noindex' });
        }
      }
    });
  }

  protected print(): void {
    if (this.browser) {
      window.print();
    }
  }
}
