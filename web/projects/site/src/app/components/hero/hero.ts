import { Location } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiHeroBanner, UiImage } from 'ui';
import { HeroDisplay } from '../../hero/hero.models';

/**
 * Accroche du haut de la page d'accueil (maquettes « Desktop » et « Mobile ») : titre, introduction, deux boutons
 * dont les cibles sont fixes. Un texte vide dans la langue affichée donne un repère provisoire visible, jamais le
 * texte de l'autre langue ni une valeur inventée (constitution V, FR-012). Les textes sont affichés comme du texte
 * brut (FR-015). Aucune propriété CSS physique : le même gabarit sert le français et l'arabe (miroir par `dir`).
 */
@Component({
  selector: 'cjd-hero',
  imports: [TranslocoDirective, UiHeroBanner, UiImage],
  template: `
    <ui-hero-banner
      *transloco="let t"
      [heading]="hero().title"
      [highlightedWord]="hero().highlightedWord"
      [intro]="hero().intro"
      [button1]="hero().button1"
      [button2]="hero().button2"
      [placeholder]="t('hero.placeholder')"
      [primaryHref]="anchor('donation')"
      [secondaryHref]="anchor('contact')"
    >
      @if (hero().photo; as photo) {
        <!-- Photo d'accroche en 27:20 (SPEC 032), chargée en priorité (LCP). La description manquante reste lisible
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
          class="flex aspect-[27/20] w-full items-center justify-center rounded-2xl border border-white/30 bg-white/10 p-4 text-center font-bold"
        >
          {{ t('hero.placeholder') }}
        </div>
      }
    </ui-hero-banner>
  `,
})
export class Hero {
  private readonly location = inject(Location);

  readonly hero = input.required<HeroDisplay>();

  /** Adresse complète d'une section (même règle que `cjdAnchor`, SPEC 027). */
  protected anchor(section: string): string {
    return `${this.location.path()}#${section}`;
  }
}
