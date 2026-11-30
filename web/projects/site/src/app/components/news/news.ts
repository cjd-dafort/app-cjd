import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Language } from '../../language';
import { NewsCard as NewsCardData } from '../../news/news.models';
import { NewsCard } from './news-card';

/**
 * Section « Actualités » de l'accueil (FR-002, maquettes `Site-Actualites` et `Site-Actualites-Desktop`) : les 3
 * dernières, la première en grand sur mobile, trois cartes égales sur desktop. Aucune actualité publiée : la section est
 * absente (cas limite de la spec), pas de repère.
 */
@Component({
  selector: 'cjd-news',
  imports: [TranslocoDirective, NewsCard],
  template: `
    @if (news().length > 0) {
      <section
        *transloco="let t"
        id="news"
        aria-labelledby="news-title"
        class="scroll-mt-16 bg-sand px-5 py-10 lg:px-[120px] lg:pt-18 lg:pb-20"
      >
        <div class="mx-auto flex max-w-7xl flex-col gap-4.5 lg:gap-9">
          <div class="flex flex-col gap-2 lg:gap-2.5">
            <h2
              id="news-title"
              class="text-[28px] leading-snug font-bold text-ink lg:text-[48px] lg:leading-tight ltr:font-heading ltr:text-[31px] ltr:font-extrabold ltr:lg:text-[48px]"
            >
              {{ t('news.title') }}
            </h2>
            <p class="text-base leading-relaxed text-gray lg:text-lg">{{ t('news.intro') }}</p>
          </div>
          <ul class="grid grid-cols-1 gap-4.5 lg:grid-cols-3 lg:gap-6" role="list">
            @for (card of news(); track card.slug; let first = $first) {
              <li><cjd-news-card [card]="card" [lang]="lang()" [compact]="!first" /></li>
            }
          </ul>
        </div>
      </section>
    }
  `,
})
export class News {
  readonly news = input.required<NewsCardData[]>();
  readonly lang = input.required<Language>();
}
