import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiImage } from '../image/image';
import { PublicImage } from '../media.models';

/** Chiffre de la carte : valeur telle quelle (« 11 / 34 »), libellé, et lecture vocale si elle diffère de la valeur. */
export interface UiActionFigure {
  value: string;
  label: string;
  spoken?: string;
}

/** Contenu d'une carte, déjà dans la langue affichée. `where` : « Dafort · 4 juillet 2026 » (`actionWhere`). */
export interface UiActionCardContent {
  where: string;
  title: string;
  description: string | null;
  shortNote: string | null;
  featured: boolean;
  photo: PublicImage | null;
  figures: readonly UiActionFigure[];
}

/**
 * `auto` : le site, qui bascule à 1024 px. `phone` et `desktop` : aperçu du backoffice, où la largeur de la fenêtre ne
 * dit rien du format montré.
 */
export type UiActionCardLayout = 'auto' | 'phone' | 'desktop';

/** Classes par format, écrites en entier : Tailwind ne trouve que des chaînes complètes. */
const LAYOUTS = {
  auto: {
    radius: 'rounded-[20px] lg:rounded-[22px]',
    featured: 'lg:grid lg:grid-cols-[minmax(0,8fr)_minmax(0,7fr)]',
    featuredPhoto: 'aspect-video w-full lg:self-stretch',
    badge:
      'start-3 top-3 px-2.5 py-1 text-[13px] lg:start-4.5 lg:top-4.5 lg:px-3 lg:py-[5px] lg:text-[15px]',
    body: 'gap-2 p-4.5 pb-5 lg:gap-2.5 lg:p-6 lg:pb-[26px]',
    bodyFeatured: 'gap-2 p-4.5 pb-5 lg:justify-center lg:gap-3.5 lg:px-11 lg:py-10',
    where: 'text-sm lg:text-[14.5px] ltr:lg:text-sm',
    whereFeatured: 'text-sm lg:text-[15px]',
    text: 'text-base',
    textFeatured: 'text-base lg:text-[17px]',
    title: 'text-[20px] lg:text-[21px] ltr:text-[21px] ltr:lg:text-[23px]',
    titleFeatured:
      'text-[20px] lg:text-[30px] ltr:text-[21px] ltr:lg:text-[32px] ltr:lg:leading-[1.15]',
    note: 'mt-1.5 lg:mt-auto lg:pt-3',
    noteFeatured: 'mt-1.5 lg:pt-1.5',
    figures: 'mt-2 pt-3.5 lg:pt-4',
    figuresAlone: 'lg:mt-auto',
    figure: 'gap-0.5 lg:gap-1',
    value: 'text-[28px] lg:text-[32px]',
    photo: '[&_img]:h-[180px] lg:[&_img]:h-56',
  },
  phone: {
    radius: 'rounded-[20px]',
    featured: '',
    featuredPhoto: 'aspect-video',
    badge: 'start-3 top-3 px-2.5 py-1 text-[13px]',
    body: 'gap-2 p-4.5 pb-5',
    bodyFeatured: 'gap-2 p-4.5 pb-5',
    where: 'text-sm',
    whereFeatured: 'text-sm',
    text: 'text-base',
    textFeatured: 'text-base',
    title: 'text-[20px] ltr:text-[21px]',
    titleFeatured: 'text-[20px] ltr:text-[21px]',
    note: 'mt-1.5',
    noteFeatured: 'mt-1.5',
    figures: 'mt-2 pt-3.5',
    figuresAlone: '',
    figure: 'gap-0.5',
    value: 'text-[28px]',
    photo: '[&_img]:h-[180px]',
  },
  desktop: {
    radius: 'rounded-[22px]',
    featured: 'grid grid-cols-[minmax(0,8fr)_minmax(0,7fr)]',
    featuredPhoto: 'aspect-video w-full self-stretch',
    badge: 'start-4.5 top-4.5 px-3 py-[5px] text-[15px]',
    body: 'gap-2.5 p-6 pb-[26px]',
    bodyFeatured: 'justify-center gap-3.5 px-11 py-10',
    where: 'text-[14.5px] ltr:text-sm',
    whereFeatured: 'text-[15px]',
    text: 'text-base',
    textFeatured: 'text-[17px]',
    title: 'text-[21px] ltr:text-[23px]',
    titleFeatured: 'text-[30px] ltr:text-[32px] ltr:leading-[1.15]',
    note: 'mt-auto pt-3',
    noteFeatured: 'pt-1.5',
    figures: 'mt-2 pt-4',
    figuresAlone: 'mt-auto',
    figure: 'gap-1',
    value: 'text-[32px]',
    photo: '[&_img]:h-56',
  },
} as const;

/** « Dafort · 4 juillet 2026 » ; sans lieu, la date seule ; sans date, le lieu seul. Chiffres occidentaux (AR aussi). */
export function actionWhere(place: string | null, date: string | null, lang: 'fr' | 'ar'): string {
  const day = date
    ? new Intl.DateTimeFormat(lang, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        numberingSystem: 'latn',
        timeZone: 'UTC',
      }).format(new Date(`${date}T00:00:00Z`))
    : null;
  return [place, day].filter((part) => !!part).join(' · ');
}

/**
 * Carte d'une action (maquettes `Main`, `Desktop` et aperçu de `BO-*-Action`) : photo, « lieu · date », titre,
 * description, mention courte et chiffres. Le site et l'aperçu du backoffice partagent ce composant (SPEC 006.3,
 * FR-003). Aucun texte en dur : les libellés sont fournis par l'écran.
 */
@Component({
  selector: 'ui-action-card',
  imports: [UiImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0' },
  template: `
    <article
      class="flex w-full min-w-0 flex-col overflow-hidden bg-white"
      [class]="
        classes().radius +
        ' ' +
        (card().featured && (card().photo || labelPhotoMissing()) ? classes().featured : '')
      "
      [attr.data-featured]="card().featured ? '' : null"
    >
      @if (card().photo; as photo) {
        <div
          class="relative"
          [class]="
            card().featured
              ? classes().featuredPhoto +
                ' overflow-hidden [&_img]:absolute [&_img]:inset-0 [&_img]:size-full [&_img]:object-cover [&_p]:absolute [&_p]:inset-x-0 [&_p]:bottom-0 [&_p]:bg-white [&_p]:px-3 [&_p]:py-1'
              : classes().photo + ' [&_img]:w-full [&_img]:object-cover'
          "
        >
          @if (card().featured && labelFeatured()) {
            <span
              data-featured-badge
              class="absolute z-10 rounded-full bg-gold font-bold text-navy"
              [class]="classes().badge"
              >{{ labelFeatured() }}</span
            >
          }
          <ui-image
            [image]="photo"
            [sizes]="
              card().featured
                ? '(max-width: 1024px) 100vw, 640px'
                : '(max-width: 1024px) 100vw, 400px'
            "
            [labelDescriptionMissing]="labelDescriptionMissing()"
          />
        </div>
      } @else if (labelPhotoMissing()) {
        <p
          data-photo-missing
          class="flex items-center justify-center bg-line p-4 text-center text-sm text-gray"
          [class]="card().featured ? 'aspect-video' : 'aspect-[12/7]'"
        >
          {{ labelPhotoMissing() }}
        </p>
      }
      <div
        class="flex min-w-0 grow flex-col wrap-anywhere"
        [class]="card().featured ? classes().bodyFeatured : classes().body"
      >
        <p
          class="font-medium text-blue"
          [class]="card().featured ? classes().whereFeatured : classes().where"
        >
          {{ card().where }}
        </p>
        <h3
          class="leading-[1.45] font-bold text-ink ltr:font-heading ltr:leading-[1.2] ltr:font-extrabold"
          [class]="card().featured ? classes().titleFeatured : classes().title"
        >
          {{ card().title }}
        </h3>
        @if (card().description) {
          <p
            class="leading-[1.8] text-gray ltr:leading-[1.6]"
            [class]="card().featured ? classes().textFeatured : classes().text"
          >
            {{ card().description }}
          </p>
        }
        @if (card().shortNote) {
          <p
            data-short-note
            class="flex items-center gap-2 text-[15px] font-medium text-navy"
            [class]="card().featured ? classes().noteFeatured : classes().note"
          >
            <span aria-hidden="true" class="size-2 shrink-0 bg-gold"></span>{{ card().shortNote }}
          </p>
        }
        @if (card().figures.length > 0) {
          <dl
            class="grid grid-cols-3 gap-3 border-t border-line-soft"
            [class]="
              classes().figures +
              ' ' +
              (card().shortNote || card().featured ? '' : classes().figuresAlone)
            "
            [attr.aria-label]="figuresLabel()"
          >
            @for (figure of card().figures; track $index) {
              <div class="flex flex-col-reverse justify-end" [class]="classes().figure">
                <dt class="text-sm leading-[1.5] text-gray ltr:leading-[1.35]">
                  {{ figure.label }}
                </dt>
                <dd
                  data-figure
                  [attr.aria-hidden]="figure.spoken ? 'true' : null"
                  class="font-heading leading-none font-extrabold text-navy tabular-nums"
                  [class]="valueSize(figure.value)"
                >
                  <bdi dir="ltr">{{ figure.value }}</bdi>
                </dd>
                @if (figure.spoken) {
                  <dd class="sr-only">{{ figure.spoken }}</dd>
                }
              </div>
            }
          </dl>
        }
      </div>
    </article>
  `,
})
export class UiActionCard {
  readonly card = input.required<UiActionCardContent>();
  readonly layout = input<UiActionCardLayout>('auto');
  /** Nom accessible de la liste des chiffres (« Résultats »). */
  readonly figuresLabel = input.required<string>();
  /** Pastille sur la photo d'une action à la une (« À la une ») ; vide : aucune. */
  readonly labelFeatured = input('');
  /** Repère sous une photo sans description ; vide : rien. */
  readonly labelDescriptionMissing = input('');
  /** Texte du cadre vide quand il n'y a pas de photo (aperçu) ; vide : pas de cadre (site). */
  readonly labelPhotoMissing = input('');

  protected readonly classes = computed(() => LAYOUTS[this.layout()]);
  /** Une colonne fait un tiers de la carte : « 57 » et « 11 / 34 » à la taille de la planche, sur une ligne ; au-delà plus petit. */
  protected valueSize(value: string): string {
    return value.length > 8 ? 'text-base' : this.classes().value + ' whitespace-nowrap';
  }
}
