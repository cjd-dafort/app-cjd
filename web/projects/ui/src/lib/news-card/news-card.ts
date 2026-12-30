import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiImage } from '../image/image';
import { PublicImage } from '../media.models';

/** Contenu d'une carte d'actualité, déjà dans la langue affichée et la date déjà écrite. */
export interface UiNewsCardContent {
  isoDate: string;
  date: string;
  title: string;
  summary: string | null;
  cover: PublicImage | null;
}

/**
 * Carte d'une actualité (maquettes `Site-Actualites`, `Site-Actualites-Desktop` et aperçu de `BO-*-Actualite`). Le site
 * et l'aperçu du backoffice partagent ce composant (SPEC 010.2, FR-004). En `compact`, sous 1024 px, une ligne ;
 * au-delà, la carte complète. Sans `href`, le titre n'est pas un lien. Aucun texte en dur.
 */
@Component({
  selector: 'ui-news-card',
  imports: [UiImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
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
      } @else if (labelPhotoMissing()) {
        <p
          data-photo-missing
          class="flex h-[196px] shrink-0 items-center justify-center bg-line p-4 text-sm text-gray lg:h-56"
        >
          {{ labelPhotoMissing() }}
        </p>
      }
      <div
        class="flex min-w-0 grow flex-col gap-2"
        [class]="
          compact() ? 'lg:gap-2.5 lg:p-6 lg:pb-6.5' : 'p-4.5 pb-5 lg:gap-2.5 lg:p-6 lg:pb-6.5'
        "
      >
        <time [attr.datetime]="card().isoDate" class="text-sm font-medium text-blue">{{
          card().date
        }}</time>
        <h3
          class="leading-tight font-bold text-ink ltr:font-heading ltr:font-extrabold"
          [class]="compact() ? 'text-lg lg:text-[23px]' : 'text-[22px] lg:text-[23px]'"
        >
          @if (href(); as url) {
            <a [href]="url" class="after:absolute after:inset-0 focus-visible:outline-none">{{
              card().title
            }}</a>
          } @else {
            {{ card().title }}
          }
        </h3>
        @if (card().summary) {
          <p
            class="text-base leading-relaxed text-gray"
            [class]="compact() ? 'hidden lg:block' : ''"
          >
            {{ card().summary }}
          </p>
        }
        @if (readLabel()) {
          <span
            aria-hidden="true"
            class="mt-auto min-h-11 items-center gap-2 pt-2 font-semibold text-navy"
            [class]="compact() ? 'hidden lg:inline-flex' : 'inline-flex'"
            >{{ readLabel() }}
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
        }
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
export class UiNewsCard {
  readonly card = input.required<UiNewsCardContent>();
  readonly href = input<string | null>(null);
  /** « Lire l'actualité » ; vide : pas de ligne de lecture (aperçu). */
  readonly readLabel = input('');
  readonly labelPhotoMissing = input('');
  readonly compact = input(false);
}
