import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { UiHeroBanner, splitTitle } from 'ui';

export interface CropPreviewText {
  title: string;
  /** Lieu et date d'une action, résumé d'une actualité ou introduction de l'accueil. */
  detail: string;
  highlightedWord?: string;
  button1?: string;
  button2?: string;
  /** « Dafort · 4 juillet 2026 » d'une carte, ou date d'une actualité. */
  eyebrow?: string;
  note?: string;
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
  imports: [NgTemplateOutlet, UiHeroBanner],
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
        @if (screen() === 'phone') {
          <ui-hero-banner
            class="w-full max-w-[320px] shrink-0"
            [embedded]="true"
            [attr.dir]="direction"
            [attr.lang]="language()"
            [heading]="text.title"
            [highlightedWord]="text.highlightedWord ?? ''"
            [intro]="text.detail"
            [button1]="text.button1 ?? ''"
            [button2]="text.button2 ?? ''"
            [placeholder]="missing()"
          >
            <div class="relative aspect-[27/20] w-full overflow-hidden rounded-xl">
              <ng-container [ngTemplateOutlet]="photo" />
            </div>
          </ui-hero-banner>
        } @else {
          <!-- Le haut de la page d'ordinateur en réduction : texte à gauche, photo encadrée à droite. -->
          <div
            data-testid="hero-computer"
            class="grid w-full shrink-0 grid-cols-2 items-center gap-6 rounded-xl bg-navy p-9 text-white"
            [attr.dir]="direction"
            [attr.lang]="language()"
          >
            <div class="flex min-w-0 flex-col items-start gap-2.5">
              <p class="font-heading text-[24px] leading-[1.15] font-extrabold">
                @if (cut(); as d) {
                  {{ d.before }}<span class="text-gold">{{ d.word }}</span
                  >{{ d.after }}
                } @else {
                  {{ text.title || missing() }}
                }
              </p>
              <p class="text-[9px] leading-relaxed text-white/85">{{ text.detail || missing() }}</p>
              <span class="flex gap-1.5 text-[9px] font-bold">
                <span class="rounded-md bg-gold px-2 py-1.5 text-navy">{{
                  text.button1 || missing()
                }}</span>
                <span class="rounded-md border border-white/60 px-2 py-1.5">{{
                  text.button2 || missing()
                }}</span>
              </span>
            </div>
            <div class="relative me-2 mb-2">
              <span
                aria-hidden="true"
                class="absolute start-2 -end-2 top-2 -bottom-2 rounded-lg border-2 border-gold"
              ></span>
              <div class="relative aspect-[27/20] w-full overflow-hidden rounded-lg">
                <ng-container [ngTemplateOutlet]="photo" />
              </div>
            </div>
          </div>
          <span class="self-start text-[13px] text-gray">La photo de plus près</span>
          <div
            class="relative aspect-[27/20] w-[86%] shrink-0 self-start overflow-hidden rounded-2xl"
          >
            <ng-container [ngTemplateOutlet]="photo" />
          </div>
        }
      } @else {
        @if (placements()['featuredCrop'] && screen() === 'computer') {
          <span class="self-start text-[13px] text-gray">À la une, en tête de l’année</span>
          <article
            class="grid w-full shrink-0 grid-cols-[307fr_268fr] items-center overflow-hidden rounded-xl border border-line bg-white"
            [attr.dir]="direction"
            [attr.lang]="language()"
          >
            <div class="relative aspect-video w-full overflow-hidden">
              <img
                [src]="source()"
                alt=""
                class="absolute max-w-none"
                [style]="placements()['featuredCrop']"
              />
            </div>
            <div class="flex min-w-0 flex-col gap-1 px-4 py-2">
              <span class="text-[9px] text-blue">{{ text.eyebrow }}</span>
              <strong class="font-heading text-[17px] leading-tight">{{ text.title }}</strong>
              <span class="text-[10px] leading-snug text-gray">{{ text.detail }}</span>
              @if (text.note) {
                <span class="border-t border-line-soft pt-1 text-[8px]">{{ text.note }}</span>
              }
            </div>
          </article>
        }
        <span class="self-start text-[13px] text-gray">{{
          screen() === 'phone'
            ? 'Sur téléphone, taille réelle'
            : kind() === 'news'
              ? 'Dans la liste des actualités, taille réelle'
              : 'En carte, taille réelle'
        }}</span>
        <article
          class="w-full shrink-0 self-start overflow-hidden rounded-2xl border border-line bg-white"
          [class]="screen() === 'phone' ? 'max-w-[350px]' : 'max-w-[383px]'"
          [attr.dir]="direction"
          [attr.lang]="language()"
        >
          <div class="relative aspect-[12/7] w-full overflow-hidden">
            <ng-container [ngTemplateOutlet]="photo" />
          </div>
          <div class="flex flex-col gap-2 p-6">
            <span class="text-[14px] text-blue">{{ text.eyebrow }}</span>
            <strong class="font-heading text-[22px] leading-tight">{{ text.title }}</strong>
            <span class="leading-relaxed text-gray">{{ text.detail }}</span>
            @if (text.note) {
              <span class="border-t border-line-soft pt-2 text-[14px]">{{ text.note }}</span>
            }
          </div>
        </article>
      }
      <ng-template #photo>
        <img [src]="source()" alt="" class="absolute max-w-none" [style]="placements()['crop']" />
      </ng-template>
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
  protected readonly missing = computed(() =>
    this.language() === 'ar' ? '[للتأكيد]' : '[À CONFIRMER]',
  );
  protected readonly cut = computed(() => {
    const text = this.texts()[this.language()];
    return splitTitle(text.title, text.highlightedWord ?? null);
  });
  protected readonly languages = [
    { key: 'fr', label: 'Français' },
    { key: 'ar', label: 'العربية' },
  ] as const;
  protected readonly screens = [
    { key: 'computer', label: 'Ordinateur' },
    { key: 'phone', label: 'Téléphone' },
  ] as const;
}
