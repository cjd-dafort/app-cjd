import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiNewsCard, UiNewsCardContent } from 'ui';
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
  imports: [TranslocoDirective, UiNewsCard],
  template: `
    <ui-news-card
      *transloco="let t"
      class="h-full"
      [card]="content()"
      [href]="href()"
      [readLabel]="t('news.read')"
      [compact]="compact()"
    />
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class NewsCard {
  readonly card = input.required<NewsCardData>();
  readonly lang = input.required<Language>();
  /** Ligne compacte sous 1024 px (2ᵉ et 3ᵉ actualités de l'accueil mobile). */
  readonly compact = input(false);

  protected readonly content = computed<UiNewsCardContent>(() => {
    const { displayDate, title, summary, cover } = this.card();
    const date = formatNewsDate(displayDate, this.lang());
    return { isoDate: displayDate, date, title, summary, cover };
  });
  protected readonly href = computed(() => `/${this.lang()}/actualites/${this.card().slug}`);
}
