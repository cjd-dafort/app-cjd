import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { UiHeroBanner } from 'ui';

export interface CropPreviewText {
  title: string;
  /** Lieu et date d'une action, résumé d'une actualité ou introduction de l'accueil. */
  detail: string;
  highlightedWord?: string;
  button1?: string;
  button2?: string;
}

type Language = 'fr' | 'ar';
type Screen = 'computer' | 'phone';

/**
 * « Aperçu sur le site » de la page de recadrage (SPEC 032, planches `BO-PC-Page-Recadrage` et
 * `BO-PC-Action-Recadrage`) : les textes en cours de saisie, dans la langue et pour l'écran choisis, autour de la photo
 * telle qu'elle est cadrée.
 */
@Component({
  selector: 'bo-crop-preview',
  imports: [UiHeroBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <div
      class="flex items-center justify-between gap-2.5 border-b border-line-soft px-[18px] py-2.5"
    >
      <h2 class="text-[16px] font-semibold whitespace-nowrap" style="font-family: inherit">
        Aperçu sur le site
      </h2>
      <span class="flex flex-wrap justify-end gap-2">
        <span role="group" aria-label="Langue" class="flex gap-0.5 rounded-[10px] bg-line p-0.5">
          @for (l of languages; track l.key) {
            <button
              type="button"
              class="h-11 rounded-lg px-3 aria-pressed:bg-navy aria-pressed:font-semibold aria-pressed:text-white"
              [id]="'preview-' + l.key"
              [attr.lang]="l.key"
              [attr.aria-pressed]="language() === l.key"
              (click)="language.set(l.key)"
            >
              {{ l.label }}
            </button>
          }
        </span>
        <span role="group" aria-label="Écran" class="flex gap-0.5 rounded-[10px] bg-line p-0.5">
          @for (s of screens; track s.key) {
            <button
              type="button"
              class="h-11 rounded-lg px-3 aria-pressed:bg-navy aria-pressed:font-semibold aria-pressed:text-white"
              [id]="'preview-' + s.key"
              [attr.aria-pressed]="screen() === s.key"
              (click)="screen.set(s.key)"
            >
              {{ s.label }}
            </button>
          }
        </span>
      </span>
    </div>

    <div
      tabindex="0"
      role="group"
      aria-label="La photo dans la page"
      class="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto p-[18px]"
    >
      @let text = texts()[language()];
      @let direction = language() === 'ar' ? 'rtl' : 'ltr';
      @if (kind() === 'hero') {
        <span class="self-start text-[13px] text-gray">{{
          screen() === 'phone'
            ? 'Le haut de la page, sur téléphone'
            : 'Le haut de la page, largeur 1440'
        }}</span>
        <ui-hero-banner
          class="w-full"
          [class]="screen() === 'phone' ? 'max-w-[320px]' : ''"
          [embedded]="true"
          [attr.dir]="direction"
          [attr.lang]="language()"
          [heading]="text.title"
          [highlightedWord]="text.highlightedWord ?? ''"
          [intro]="text.detail"
          [button1]="text.button1 ?? ''"
          [button2]="text.button2 ?? ''"
          [placeholder]="language() === 'ar' ? '[للتأكيد]' : '[À CONFIRMER]'"
        >
          <div class="relative aspect-[27/20] w-full overflow-hidden rounded-xl">
            <img
              [src]="source()"
              alt=""
              class="absolute max-w-none"
              [style]="placements()['crop']"
            />
          </div>
        </ui-hero-banner>
        @if (screen() === 'computer') {
          <span class="self-start text-[13px] text-gray">La photo de plus près</span>
          <div class="relative aspect-[27/20] w-full shrink-0 overflow-hidden rounded-xl">
            <img
              [src]="source()"
              alt=""
              class="absolute max-w-none"
              [style]="placements()['crop']"
            />
          </div>
        }
      } @else {
        @if (placements()['featuredCrop'] && screen() === 'computer') {
          <span class="self-start text-[13px] text-gray">À la une, en tête de l’année</span>
          <div class="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl">
            <img
              [src]="source()"
              alt=""
              class="absolute max-w-none"
              [style]="placements()['featuredCrop']"
            />
          </div>
        }
        <span class="self-start text-[13px] text-gray">{{
          screen() === 'phone'
            ? 'Sur téléphone, taille réelle'
            : kind() === 'news'
              ? 'Dans la liste des actualités, taille réelle'
              : 'En carte, taille réelle'
        }}</span>
        <article
          class="w-full max-w-[350px] shrink-0 overflow-hidden rounded-2xl border border-line bg-white"
          [attr.dir]="direction"
          [attr.lang]="language()"
        >
          <div class="relative aspect-[12/7] w-full overflow-hidden">
            <img
              [src]="source()"
              alt=""
              class="absolute max-w-none"
              [style]="placements()['crop']"
            />
          </div>
          <div class="flex flex-col gap-1 p-4">
            <strong class="text-[16px]">{{ text.title }}</strong>
            <span class="text-[13px] text-gray">{{ text.detail }}</span>
          </div>
        </article>
      }
    </div>
  `,
})
export class CropPreview {
  readonly kind = input.required<'hero' | 'action' | 'news'>();
  readonly source = input.required<string>();
  readonly placements = input.required<Record<string, Record<string, string>>>();
  readonly texts = input.required<Record<Language, CropPreviewText>>();

  protected readonly language = signal<Language>('fr');
  protected readonly screen = signal<Screen>('computer');
  protected readonly languages = [
    { key: 'fr', label: 'Français' },
    { key: 'ar', label: 'العربية' },
  ] as const;
  protected readonly screens = [
    { key: 'computer', label: 'Ordinateur' },
    { key: 'phone', label: 'Téléphone' },
  ] as const;
}
