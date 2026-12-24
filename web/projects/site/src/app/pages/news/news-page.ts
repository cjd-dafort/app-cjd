import { isPlatformBrowser } from '@angular/common';
import { Component, computed, effect, inject, input, PLATFORM_ID, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiImage } from 'ui';
import { NewsCard } from '../../components/news/news-card';
import { SiteFooter } from '../../components/site-footer/site-footer';
import { SiteHeader } from '../../components/site-header/site-header';
import { Language } from '../../language';
import { formatNewsDate } from '../../news/format-date';
import { NewsPage as NewsPageData } from '../../news/news.models';
import { SeoService } from '../../seo/seo.service';
import { PublicSettings, SETTINGS_EMPTY, valueOf } from '../../settings/settings.models';
import { SITE_URL } from '../../shared/site-url';
import { NotFound } from '../not-found/not-found';
import { footerSections, navSections } from '../home/nav-sections';

/**
 * Page d'une actualité `/:lang/actualites/:slug` (FR-002, FR-005 ; maquettes `Site-Article`, `Site-Article-Desktop`) :
 * fil d'Ariane, date, titre, résumé, image, texte enrichi (HTML nettoyé par l'API), boutons de partage WhatsApp,
 * Facebook et copie du lien, « Nous soutenir », puis deux autres actualités. Inconnue, dépubliée ou sans arabe en
 * arabe : la page « introuvable », avec un vrai code 404.
 */
@Component({
  selector: 'cjd-news-page',
  imports: [TranslocoDirective, SiteHeader, SiteFooter, UiImage, NewsCard, NotFound],
  template: `
    @if (news(); as n) {
      <ng-container *transloco="let t">
        <span id="top"></span>
        <cjd-site-header
          [lang]="lang()"
          [sections]="sections"
          [logo]="logo()"
          [home]="home()"
          [otherPath]="n.hasArabic ? '/actualites/' + n.slug : ''"
        />
        <main id="main" tabindex="-1" class="outline-none">
          <article aria-labelledby="news-page-title">
            <div
              class="mx-auto flex max-w-[800px] flex-col gap-3.5 px-5 pt-8 pb-6 lg:gap-4 lg:px-0 lg:pt-14 lg:pb-9"
            >
              <nav [attr.aria-label]="t('news.breadcrumb')" class="text-[15px] text-gray">
                <ol class="flex flex-wrap items-center gap-1.5" role="list">
                  <li>
                    <a [href]="home()" class="inline-flex min-h-11 items-center text-blue">{{
                      t('news.home')
                    }}</a>
                  </li>
                  <li aria-hidden="true">{{ lang() === 'ar' ? '‹' : '›' }}</li>
                  <li>
                    <a
                      [href]="home() + '#news'"
                      class="inline-flex min-h-11 items-center text-blue"
                      >{{ t('news.title') }}</a
                    >
                  </li>
                </ol>
              </nav>
              <time [attr.datetime]="n.displayDate" class="text-[15px] font-medium text-blue">{{
                date()
              }}</time>
              <h1
                id="news-page-title"
                class="text-[32px] leading-tight font-bold text-navy lg:text-[52px] lg:leading-[1.06] ltr:font-heading ltr:font-extrabold"
              >
                {{ n.title }}
              </h1>
              @if (n.summary) {
                <p class="text-lg leading-relaxed text-gray lg:text-xl">{{ n.summary }}</p>
              }
            </div>
            @if (n.cover; as cover) {
              <div class="mx-auto max-w-[1200px] overflow-hidden lg:rounded-3xl">
                <ui-image
                  [image]="cover"
                  [priority]="true"
                  sizes="(max-width: 1200px) 100vw, 1200px"
                  [labelDescriptionMissing]="t('image.descriptionMissing')"
                />
              </div>
            }
            <div class="mx-auto flex max-w-[800px] flex-col gap-8 px-5 pt-8 lg:px-0 lg:pt-11">
              <div
                class="news-body text-[17px] leading-[1.75] text-ink lg:text-lg"
                [innerHTML]="n.bodyHtml"
              ></div>
              <div
                class="flex flex-col gap-6 border-t border-line pt-6 lg:flex-row lg:items-start lg:justify-between lg:gap-8"
              >
                <div role="group" aria-labelledby="share-title" class="flex flex-col gap-2.5">
                  <span id="share-title" class="text-[15px] font-semibold">{{
                    t('news.share')
                  }}</span>
                  <div class="flex flex-wrap gap-2">
                    <a
                      [href]="whatsapp()"
                      target="_blank"
                      rel="noopener"
                      class="inline-flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-navy bg-navy px-4 font-semibold text-white"
                      >{{ t('news.whatsapp') }}<span class="sr-only"> — {{ t('news.newWindow') }}</span></a
                    >
                    <a
                      [href]="facebook()"
                      target="_blank"
                      rel="noopener"
                      class="inline-flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-navy bg-white px-4 font-semibold text-navy"
                      >{{ t('news.facebook') }}<span class="sr-only"> — {{ t('news.newWindow') }}</span></a
                    >
                    @if (browser) {
                      <button
                        type="button"
                        class="inline-flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-line bg-white px-4 font-semibold text-navy"
                        (click)="copy()"
                      >
                        {{ copied() ? t('news.copied') : t('news.copy') }}
                      </button>
                    }
                  </div>
                  <span role="status" class="min-h-[18px] text-sm text-success">{{
                    copied() ? t('news.copiedMessage') : copyFailed() ? t('news.copyFailed') : ''
                  }}</span>
                </div>
                <a
                  [href]="home() + '#donation'"
                  class="inline-flex min-h-[50px] shrink-0 items-center justify-center rounded-[14px] bg-gold px-5.5 font-bold text-navy lg:mt-7"
                  >{{ t('news.support') }}</a
                >
              </div>
            </div>
          </article>
          @if (n.others.length > 0) {
            <section
              aria-labelledby="news-others"
              class="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 py-12 lg:px-0 lg:pt-16 lg:pb-20"
            >
              <h2
                id="news-others"
                class="text-2xl font-bold lg:text-[32px] ltr:font-heading ltr:font-extrabold"
              >
                {{ t('news.others') }}
              </h2>
              <ul class="grid grid-cols-1 gap-4.5 lg:grid-cols-2 lg:gap-6" role="list">
                @for (other of n.others; track other.slug) {
                  <li><cjd-news-card [card]="other" [lang]="lang()" /></li>
                }
              </ul>
            </section>
          }
        </main>
        <cjd-site-footer
          [settings]="settings()"
          [sections]="footer"
          [home]="home()"
          [whatsappMessage]="t('contact.whatsappMessage')"
        />
      </ng-container>
    } @else {
      <cjd-not-found [settings]="settings()" />
    }
  `,
  styles: `
    .news-body ::ng-deep p {
      margin: 0 0 1rem;
    }
    .news-body ::ng-deep ul,
    .news-body ::ng-deep ol {
      margin: 0 0 1rem;
      padding-inline-start: 1.4rem;
    }
    .news-body ::ng-deep ul {
      list-style: disc;
    }
    .news-body ::ng-deep ol {
      list-style: decimal;
    }
    .news-body ::ng-deep li + li {
      margin-block-start: 0.375rem;
    }
    .news-body ::ng-deep a {
      color: var(--color-blue);
      text-decoration: underline;
    }
    .news-body ::ng-deep strong {
      font-weight: 600;
    }
  `,
})
export class NewsPage {
  private readonly seo = inject(SeoService);
  private readonly siteUrl = inject(SITE_URL);
  protected readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly lang = input.required<Language>();
  /** Lié depuis le résolveur : `null` si l'actualité n'est pas en ligne. */
  readonly news = input<NewsPageData | null>(null);
  readonly settings = input<PublicSettings>(SETTINGS_EMPTY);

  protected readonly sections = navSections(false);
  protected readonly footer = footerSections();
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);
  protected readonly home = computed(() => `/${this.lang()}`);
  protected readonly logo = computed(() => valueOf(this.settings(), 'logo'));
  protected readonly date = computed(() => {
    const n = this.news();
    return n ? formatNewsDate(n.displayDate, this.lang()) : '';
  });
  protected readonly url = computed(
    () => `${this.siteUrl}/${this.lang()}/actualites/${this.news()?.slug ?? ''}`,
  );
  protected readonly whatsapp = computed(
    () => `https://wa.me/?text=${encodeURIComponent(`${this.news()?.title ?? ''} ${this.url()}`)}`,
  );
  protected readonly facebook = computed(
    () => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(this.url())}`,
  );

  constructor() {
    // Sans actualité, <cjd-not-found> pose lui-même le code 404 de la réponse serveur.
    effect(() => {
      const n = this.news();
      if (n) {
        this.seo.applyNews(this.lang(), n, this.settings());
      }
    });
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url());
      this.copied.set(true);
      this.copyFailed.set(false);
    } catch {
      this.copied.set(false);
      this.copyFailed.set(true);
    }
  }
}
