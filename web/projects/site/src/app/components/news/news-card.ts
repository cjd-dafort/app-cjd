import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiImage } from 'ui';
import { Language } from '../../language';
import { formatNewsDate } from '../../news/format-date';
import { NewsCard as NewsCardData } from '../../news/news.models';

/**
 * Carte d'une actualité (maquettes `Site-Actualites`, `Site-Actualites-Desktop`, « Autres actualités » de
 * `Site-Article`) : image, date, titre, résumé, lien « Lire l'actualité ». En `compact`, sous 1024 px, une ligne
 * (vignette carrée, date, titre) ; au-delà, la carte complète.
 */
@Component({
  selector: 'cjd-news-card',
  imports: [TranslocoDirective, UiImage],
  template: `
    <article
      *transloco="let t"
      class="relative flex h-full overflow-hidden bg-white"
      [class]="
        compact()
          ? 'items-center gap-3.5 rounded-[18px] p-3 lg:flex-col lg:items-stretch lg:gap-0 lg:rounded-[22px] lg:p-0'
          : 'flex-col rounded-[20px] lg:rounded-[22px]'
      "
    >
      @if (card().cover; as cover) {
        <div
          class="shrink-0 overflow-hidden [&_img]:h-full [&_img]:object-cover"
          [class]="
            compact() ? 'size-24 rounded-xl lg:h-56 lg:w-full lg:rounded-none' : 'h-[196px] lg:h-56'
          "
        >
          <ui-image
            class="block h-full"
            [image]="cover"
            sizes="(max-width: 1024px) 100vw, 400px"
            [labelDescriptionMissing]="''"
          />
        </div>
      }
      <div
        class="flex min-w-0 grow flex-col gap-2"
        [class]="
          compact() ? 'lg:gap-2.5 lg:p-6 lg:pb-6.5' : 'p-4.5 pb-5 lg:gap-2.5 lg:p-6 lg:pb-6.5'
        "
      >
        <time [attr.datetime]="card().displayDate" class="text-sm font-medium text-blue">{{
          date()
        }}</time>
        <h3
          class="leading-tight font-bold text-ink ltr:font-heading ltr:font-extrabold"
          [class]="compact() ? 'text-lg lg:text-[23px]' : 'text-[22px] lg:text-[23px]'"
        >
          <a [href]="href()" class="after:absolute after:inset-0 focus-visible:outline-none">{{
            card().title
          }}</a>
        </h3>
        @if (card().summary) {
          <p
            class="text-base leading-relaxed text-gray"
            [class]="compact() ? 'hidden lg:block' : ''"
          >
            {{ card().summary }}
          </p>
        }
        <span
          aria-hidden="true"
          class="mt-auto min-h-11 items-center gap-2 pt-2 font-semibold text-navy"
          [class]="compact() ? 'hidden lg:inline-flex' : 'inline-flex'"
          >{{ t('news.read') }}
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="rtl:-scale-x-100"
          >
            <path d="M5 12h14M13 6l6 6-6 6" /></svg
        ></span>
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
    }
    article:has(a:focus-visible) {
      outline: 3px solid var(--color-gold);
      outline-offset: 2px;
    }
  `,
})
export class NewsCard {
  readonly card = input.required<NewsCardData>();
  readonly lang = input.required<Language>();
  /** Ligne compacte sous 1024 px (2ᵉ et 3ᵉ actualités de l'accueil mobile). */
  readonly compact = input(false);

  protected readonly date = computed(() => formatNewsDate(this.card().displayDate, this.lang()));
  protected readonly href = computed(() => `/${this.lang()}/actualites/${this.card().slug}`);
}
