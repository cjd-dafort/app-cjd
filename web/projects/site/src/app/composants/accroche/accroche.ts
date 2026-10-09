import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { CjdImage } from 'ui';
import { AffichageAccroche } from '../../accroche/accroche.models';
import { decouperTitre } from '../../accroche/decouper-titre';

/**
 * Accroche du haut de la page d'accueil (maquettes « Desktop » et « Mobile ») : titre, introduction, deux boutons
 * dont les cibles sont fixes. Un texte vide dans la langue affichée donne un repère provisoire visible, jamais le
 * texte de l'autre langue ni une valeur inventée (constitution V, FR-012). Les textes sont affichés comme du texte
 * brut (FR-015). Aucune propriété CSS physique : le même gabarit sert le français et l'arabe (miroir par `dir`).
 */
@Component({
  selector: 'cjd-accroche',
  imports: [TranslocoDirective, CjdImage],
  template: `
    <section *transloco="let t" aria-labelledby="titre-accroche" class="bg-nuit text-blanc">
      <div
        class="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 lg:flex-row lg:items-center lg:gap-12 lg:py-16"
      >
        <div class="flex flex-1 flex-col gap-5">
          <h1
            id="titre-accroche"
            class="font-titre text-[34px] leading-[1.1] font-extrabold lg:text-5xl"
          >
            @if (titreDecoupe(); as d) {
              {{ d.avant }}<span id="accroche-mot-valeur" class="text-or">{{ d.mot }}</span>{{ d.apres }}
            } @else {
              {{ accroche().titre ?? t('accroche.repere') }}
            }
          </h1>
          <p class="text-lg leading-relaxed text-blanc/85">
            {{ accroche().intro ?? t('accroche.repere') }}
          </p>
          <div class="flex flex-wrap gap-3">
            <a
              id="accroche-bouton-principal"
              href="#don"
              class="inline-flex min-h-11 items-center rounded-xl bg-or px-5 font-bold text-nuit"
            >
              {{ accroche().bouton1 ?? t('accroche.repere') }}
            </a>
            <a
              id="accroche-bouton-secondaire"
              href="#contact"
              class="inline-flex min-h-11 items-center rounded-xl border border-blanc/60 px-5 font-bold text-blanc"
            >
              {{ accroche().bouton2 ?? t('accroche.repere') }}
            </a>
          </div>
        </div>
        <div class="flex-1" data-testid="photo-accroche">
          @if (accroche().photo; as photo) {
            <!-- Photo d'accroche : chargée en priorité (LCP). La description manquante reste lisible sur fond nuit. -->
            <div class="overflow-hidden rounded-2xl outline-2 outline-offset-4 outline-or [&_p]:text-or">
              <cjd-image
                [image]="photo"
                [priorite]="true"
                sizes="(max-width: 1024px) 100vw, 560px"
                [libelleDescriptionAbsente]="t('image.descriptionAbsente')"
              />
            </div>
          } @else {
            <div
              id="accroche-photo-absente"
              class="flex aspect-3/2 w-full items-center justify-center rounded-2xl border border-blanc/30 bg-blanc/10 p-4 text-center font-bold"
            >
              {{ t('accroche.repere') }}
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class Accroche {
  readonly accroche = input.required<AffichageAccroche>();

  /** Le titre coupé autour du mot en or, ou `null` quand il n'y a rien à mettre en valeur (R-06). */
  protected readonly titreDecoupe = computed(() => decouperTitre(this.accroche().titre, this.accroche().motValeur));
}
