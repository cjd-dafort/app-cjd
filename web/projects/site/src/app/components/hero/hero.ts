import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiImage } from 'ui';
import { HeroDisplay } from '../../hero/hero.models';
import { splitTitle } from '../../hero/split-title';
import { AnchorLink } from '../../shared/anchor-link';

/**
 * Accroche du haut de la page d'accueil (maquettes « Desktop » et « Mobile ») : titre, introduction, deux boutons
 * dont les cibles sont fixes. Un texte vide dans la langue affichée donne un repère provisoire visible, jamais le
 * texte de l'autre langue ni une valeur inventée (constitution V, FR-012). Les textes sont affichés comme du texte
 * brut (FR-015). Aucune propriété CSS physique : le même gabarit sert le français et l'arabe (miroir par `dir`).
 */
@Component({
  selector: 'cjd-hero',
  imports: [TranslocoDirective, UiImage, AnchorLink],
  template: `
    <section *transloco="let t" aria-labelledby="title-hero" class="bg-navy text-white">
      <div
        class="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 lg:flex-row lg:items-center lg:gap-12 lg:py-16"
      >
        <div class="flex flex-1 flex-col gap-5">
          <h1
            id="title-hero"
            class="font-heading text-[34px] leading-[1.1] font-extrabold lg:text-5xl"
          >
            @if (titleCut(); as d) {
              {{ d.before }}<span id="hero-highlighted-word" class="text-gold">{{ d.word }}</span
              >{{ d.after }}
            } @else {
              {{ hero().title ?? t('hero.placeholder') }}
            }
          </h1>
          <p class="text-lg leading-relaxed text-white/85">
            {{ hero().intro ?? t('hero.placeholder') }}
          </p>
          <div class="flex flex-wrap gap-3">
            <a
              id="hero-button-principal"
              cjdAnchor="donation"
              class="inline-flex min-h-11 items-center rounded-xl bg-gold px-5 font-bold text-navy"
            >
              {{ hero().button1 ?? t('hero.placeholder') }}
            </a>
            <a
              id="hero-button-secondary"
              cjdAnchor="contact"
              class="inline-flex min-h-11 items-center rounded-xl border border-white/60 px-5 font-bold text-white"
            >
              {{ hero().button2 ?? t('hero.placeholder') }}
            </a>
          </div>
        </div>
        <div class="flex-1" data-testid="photo-hero">
          @if (hero().photo; as photo) {
            <!-- Photo d'accroche en 16:9 (SPEC 003.1), chargée en priorité (LCP). La description manquante reste lisible
                 sur fond nuit ; ui-image prend le format des dimensions de l'image. -->
            <div
              class="overflow-hidden rounded-2xl outline-2 outline-offset-4 outline-gold [&_p]:text-gold"
            >
              <ui-image
                [image]="photo"
                [priority]="true"
                sizes="(max-width: 1024px) 100vw, 560px"
                [labelDescriptionMissing]="t('image.descriptionMissing')"
              />
            </div>
          } @else {
            <div
              id="hero-photo-missing"
              class="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/30 bg-white/10 p-4 text-center font-bold"
            >
              {{ t('hero.placeholder') }}
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class Hero {
  readonly hero = input.required<HeroDisplay>();

  /** Le titre coupé autour du mot en or, ou `null` quand il n'y a rien à mettre en valeur (R-06). */
  protected readonly titleCut = computed(() =>
    splitTitle(this.hero().title, this.hero().highlightedWord),
  );
}
