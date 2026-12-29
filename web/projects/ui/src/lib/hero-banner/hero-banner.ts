import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { splitTitle } from './split-title';

/**
 * Accroche du haut de la page d'accueil, partagée par le site et par l'aperçu en direct du backoffice (SPEC 004,
 * SPEC 032 vue 004.2) : titre avec son mot en or, introduction, deux boutons. La photo est projetée. Un texte vide
 * donne le repère `placeholder`, jamais le texte de l'autre langue (constitution V). `embedded` : rendu dans une
 * colonne du backoffice (une seule colonne, pas de `h1`, pas de lien).
 */
@Component({
  selector: 'ui-hero-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section
      [attr.aria-labelledby]="embedded() ? null : 'title-hero'"
      class="bg-navy text-white"
      [class.rounded-2xl]="embedded()"
    >
      <div
        class="flex flex-col"
        [class]="
          embedded()
            ? 'gap-4 p-5'
            : 'mx-auto max-w-6xl gap-8 px-4 py-10 lg:flex-row lg:items-center lg:gap-12 lg:py-16'
        "
      >
        <div class="flex flex-1 flex-col" [class]="embedded() ? 'order-2 gap-3' : 'gap-5'">
          @if (embedded()) {
            <p class="font-heading text-[26px] leading-[1.15] font-extrabold">
              @if (titleCut(); as d) {
                {{ d.before }}<span class="text-gold">{{ d.word }}</span
                >{{ d.after }}
              } @else {
                {{ heading() ?? placeholder() }}
              }
            </p>
          } @else {
            <h1
              id="title-hero"
              class="font-heading text-[34px] leading-[1.1] font-extrabold lg:text-5xl"
            >
              @if (titleCut(); as d) {
                {{ d.before }}<span id="hero-highlighted-word" class="text-gold">{{ d.word }}</span
                >{{ d.after }}
              } @else {
                {{ heading() ?? placeholder() }}
              }
            </h1>
          }
          <p class="leading-relaxed text-white/85" [class]="embedded() ? 'text-[15px]' : 'text-lg'">
            {{ intro() ?? placeholder() }}
          </p>
          <div class="flex flex-wrap gap-3">
            <a
              [attr.id]="embedded() ? null : 'hero-button-principal'"
              [attr.href]="primaryHref()"
              class="inline-flex min-h-11 items-center rounded-xl bg-gold px-5 font-bold text-navy"
            >
              {{ button1() ?? placeholder() }}
            </a>
            <a
              [attr.id]="embedded() ? null : 'hero-button-secondary'"
              [attr.href]="secondaryHref()"
              class="inline-flex min-h-11 items-center rounded-xl border border-white/60 px-5 font-bold text-white"
            >
              {{ button2() ?? placeholder() }}
            </a>
          </div>
        </div>
        <div class="flex-1" [class.order-1]="embedded()" data-testid="photo-hero">
          <ng-content />
        </div>
      </div>
    </section>
  `,
})
export class UiHeroBanner {
  /** Titre affiché (`title` est réservé par le DOM). */
  readonly heading = input.required<string | null>();
  readonly highlightedWord = input<string | null>(null);
  readonly intro = input<string | null>(null);
  readonly button1 = input<string | null>(null);
  readonly button2 = input<string | null>(null);
  readonly placeholder = input.required<string>();
  readonly primaryHref = input<string | null>(null);
  readonly secondaryHref = input<string | null>(null);
  readonly embedded = input(false);

  protected readonly titleCut = computed(() => splitTitle(this.heading(), this.highlightedWord()));
}
