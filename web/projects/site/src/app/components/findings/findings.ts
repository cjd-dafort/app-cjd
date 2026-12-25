import { Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { FindingsDisplay } from '../../findings/findings.models';
import { CountUp, Slam, countable } from './count-up';
import { AnchorLink } from '../../shared/anchor-link';

/**
 * Section « Constat » de la page d'accueil (maquettes `Main`, `Desktop`, `Mobile-AR`, `Desktop-AR`) : titre, grands
 * chiffres de départ, texte d'explication, « Les premiers résultats » et lien vers les actions. Un titre ou un texte vide
 * donne un repère visible ; un bloc sans élément est masqué (FR-014). Un résultat à confirmer s'affiche entre crochets,
 * sans animation (FR-007). La région porte un nom fixe (« Le constat ») : son titre peut être un repère, comme celui de
 * l'accroche, et deux régions ne doivent pas porter le même nom. Les nombres restent en chiffres occidentaux, de gauche à droite, y compris en arabe.
 */
@Component({
  selector: 'cjd-findings',
  imports: [TranslocoDirective, CountUp, Slam, AnchorLink],
  styles: `
    @media (prefers-reduced-motion: no-preference) {
      .cjd-slam {
        animation: cjd-slam 0.7s cubic-bezier(0.2, 1.4, 0.4, 1) both;
        transform-origin: bottom;
      }
    }
    @keyframes cjd-slam {
      from {
        opacity: 0;
        transform: scale(1.6);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
  `,
  template: `
    <section
      *transloco="let t"
      id="findings"
      [attr.aria-label]="t('nav.findings')"
      class="scroll-mt-16 bg-sand px-5 py-16 lg:py-24"
    >
      <div
        class="mx-auto flex max-w-6xl flex-col gap-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16"
      >
        <div class="flex flex-col gap-7">
          <h2
            id="findings-title"
            class="text-[28px] leading-snug font-bold text-balance text-ink lg:text-[40px] lg:leading-tight ltr:font-heading ltr:font-extrabold"
          >
            {{ findings().title ?? t('findings.placeholder') }}
          </h2>

          @if (findings().keyFigures.length > 0) {
            <ul class="flex flex-col gap-4.5" data-testid="key-figures">
              @for (figure of figures(); track $index; let first = $first) {
                <li class="flex items-baseline gap-4">
                  <span class="sr-only">{{ figure.value }}</span>
                  <span
                    dir="ltr"
                    aria-hidden="true"
                    class="shrink-0 font-heading leading-[0.9] font-extrabold tracking-tight text-navy tabular-nums"
                    [class]="first ? 'text-[96px] lg:text-[120px]' : 'text-[64px] lg:text-[80px]'"
                  >
                    @if (figure.count; as c) {
                      <span [cjdCountUp]="c.number">{{ c.number }}</span
                      >{{ c.rest }}
                    } @else {
                      <span cjdSlam class="inline-block">{{ figure.value }}</span>
                    }
                  </span>
                  <span class="text-base leading-relaxed text-gray lg:text-lg">{{
                    figure.label
                  }}</span>
                </li>
              }
            </ul>
          }

          <p class="text-[17px] leading-relaxed text-gray rtl:leading-loose">
            {{ findings().explanation ?? t('findings.placeholder') }}
          </p>

          <a
            cjdAnchor="actions"
            id="findings-see-actions"
            class="hidden min-h-11 items-center gap-2 self-start font-semibold text-blue lg:inline-flex"
            >{{ t('findings.seeActions') }}</a
          >
        </div>

        @if (findings().examResults.length > 0) {
          <div
            class="flex flex-col rounded-[22px] bg-navy px-5.5 pt-6.5 pb-2.5 text-white lg:px-8 lg:pt-8"
            data-testid="exam-results"
          >
            <h3 class="mb-2 text-[21px] leading-snug font-bold ltr:font-heading">
              {{ t('findings.resultsTitle') }}
            </h3>
            <ul>
              @for (result of findings().examResults; track $index; let last = $last) {
                <li
                  class="flex flex-col gap-1.5 py-4"
                  [class.border-b]="!last"
                  [class.border-white/15]="!last"
                >
                  <span class="sr-only"
                    >{{ t('findings.outOf', { admitted: result.admitted, total: result.total }) }}
                    @if (result.toConfirm) {
                      — {{ t('findings.toConfirm') }}
                    }
                  </span>
                  <span
                    dir="ltr"
                    aria-hidden="true"
                    class="self-start font-heading text-[44px] leading-none font-extrabold text-gold tabular-nums"
                    [attr.data-to-confirm]="result.toConfirm ? 'true' : null"
                  >
                    @if (result.toConfirm) {
                      [{{ result.admitted }}]
                    } @else {
                      <span [cjdCountUp]="result.admitted">{{ result.admitted }}</span>
                    }
                    <span class="text-2xl text-navy-text"> / {{ result.total }}</span>
                  </span>
                  <span class="text-base leading-relaxed text-navy-text">{{ result.label }}</span>
                </li>
              }
            </ul>
          </div>
        }

        <a
          cjdAnchor="actions"
          class="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-blue lg:hidden"
          >{{ t('findings.seeActions') }}</a
        >
      </div>
    </section>
  `,
})
export class Findings {
  readonly findings = input.required<FindingsDisplay>();

  /** Chiffres de départ avec, quand la valeur commence par un entier non nul, ce qu'il faut compter (R-07). */
  protected readonly figures = computed(() =>
    this.findings().keyFigures.map((figure) => ({ ...figure, count: countable(figure.value) })),
  );
}
