import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiMoney, UiShareBars, UiShareLine, UiStackedBar } from 'ui';
import { Language } from '../language';
import { formatNewsDate } from '../news/format-date';
import { AnchorLink } from '../shared/anchor-link';
import { isolateYears } from '../shared/isolate-years';
import { PublicTransparency } from './transparency.models';

/**
 * Section « Transparence » (SPEC 015, US6 ; planches Site-Transparence et Site-Transparence-Desktop) : introduction
 * avec l'exercice, part des dépenses allée directement aux élèves, ressources (barre empilée et légende), dépenses par
 * groupe, montant restant, bailleurs cités et nombre de dons, « Faire un don », « Bilan complet (PDF) », date de
 * publication. Chiffres latins avec séparateur de milliers dans les deux langues. Au téléphone une seule colonne ; sur
 * ordinateur deux colonnes (texte et bailleurs à gauche, chiffres à droite).
 */
@Component({
  selector: 'cjd-transparency',
  imports: [TranslocoDirective, NgOptimizedImage, UiStackedBar, UiShareBars, UiMoney, AnchorLink],
  template: `
    <section
      *transloco="let t"
      id="transparency"
      aria-labelledby="transparency-title"
      class="scroll-mt-16 bg-sand px-5 py-14 lg:px-[120px] lg:py-24"
    >
      <div
        class="mx-auto flex max-w-7xl flex-col gap-5 lg:grid lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16"
      >
        <div class="contents lg:flex lg:flex-col lg:gap-6">
          <div class="order-1 flex flex-col gap-3 lg:order-none">
            <p class="text-[13px] font-bold tracking-wider text-blue uppercase">
              {{ t('transparency.eyebrow') }}
            </p>
            @if (level() === 1) {
              <h1 id="transparency-title" [class]="titleClass">{{ t('transparency.title') }}</h1>
            } @else {
              <h2 id="transparency-title" [class]="titleClass">{{ t('transparency.title') }}</h2>
            }
            <p class="text-[17px] leading-relaxed text-gray lg:text-lg">{{ texts().intro }}</p>
          </div>

          <!-- Sans dépense, un pourcentage « 0 % aux élèves » serait trompeur : l'encart est omis. -->
          @if (data().expenses.total > 0) {
            <p
              id="transparency-direct"
              class="order-2 flex flex-col gap-1 rounded-[22px] bg-navy p-6 text-white lg:order-none lg:p-8"
            >
              <strong
                class="text-[56px] leading-none font-extrabold text-gold tabular-nums lg:text-[72px] ltr:font-heading"
                ><bdi dir="ltr">{{ data().directShare }} %</bdi></strong
              >
              <span class="text-[17px] leading-relaxed">{{ texts().directShare }}</span>
            </p>
          }

          <div class="order-6 flex flex-col gap-3 lg:order-none" id="transparency-funders">
            <h3 class="text-lg font-bold text-ink ltr:font-heading">
              {{ t('transparency.funders') }}
            </h3>
            @if (data().funders.length) {
              <ul class="flex flex-wrap gap-3">
                @for (f of data().funders; track f.name) {
                  <li
                    class="flex min-h-[76px] min-w-[76px] items-center justify-center rounded-2xl bg-white p-2 lg:min-h-[92px] lg:min-w-[92px]"
                  >
                    @if (f.logoUrl; as logo) {
                      <span class="relative block size-[60px] lg:size-[76px]">
                        <img [ngSrc]="logo" fill class="object-contain" [alt]="f.name" />
                      </span>
                    } @else {
                      <span class="px-2 text-[15px] font-semibold text-navy">{{ f.name }}</span>
                    }
                  </li>
                }
              </ul>
            }
            @if (data().donationCount > 0) {
              <p class="text-[15px] text-gray">
                {{ t('transparency.donations.' + donationForm(), { count: data().donationCount }) }}
              </p>
            }
          </div>

          <div class="order-7 flex flex-wrap gap-3 print:hidden lg:order-none">
            <a
              cjdAnchor="donation"
              [anchorPage]="level() === 1 ? home() : ''"
              class="inline-flex min-h-11 items-center rounded-xl bg-gold px-5 font-bold text-navy"
              >{{ t('transparency.donate') }}</a
            >
            @if (level() === 1) {
              <button
                id="transparency-print"
                type="button"
                class="inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-navy px-5 font-semibold text-navy"
                (click)="print.emit()"
              >
                {{ t('transparency.print') }}
              </button>
            } @else {
              <a
                id="transparency-full"
                [href]="home() + '/transparence'"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-navy px-5 font-semibold text-navy"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  class="size-5 fill-none stroke-current stroke-2"
                >
                  <path
                    d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                {{ t('transparency.full') }}
              </a>
            }
          </div>
        </div>

        <div class="contents lg:flex lg:flex-col lg:gap-5">
          <section
            aria-labelledby="transparency-income-title"
            class="order-3 flex flex-col gap-3 rounded-[22px] border border-line bg-white p-5 lg:order-none lg:p-7"
          >
            <div class="flex items-baseline justify-between gap-2">
              <h3 id="transparency-income-title" class="text-lg font-bold text-ink">
                {{ t('transparency.income') }}
              </h3>
              <p class="text-lg font-bold text-navy tabular-nums">
                <ui-money [value]="data().income.total" [unit]="t('transparency.currency')" />
              </p>
            </div>
            <ui-stacked-bar
              [label]="t('transparency.incomeLabel', { label: yearLabel() })"
              [parts]="data().income.parts"
              [unit]="t('transparency.currency')"
              [labelSeparator]="t('transparency.labelSeparator')"
              [partSeparator]="t('transparency.partSeparator')"
            />
          </section>

          <section
            aria-labelledby="transparency-expenses-title"
            class="order-4 flex flex-col gap-3 rounded-[22px] border border-line bg-white p-5 lg:order-none lg:p-7"
          >
            <div class="flex items-baseline justify-between gap-2">
              <h3 id="transparency-expenses-title" class="text-lg font-bold text-ink">
                {{ t('transparency.expenses') }}
              </h3>
              <p class="text-lg font-bold text-navy tabular-nums">
                <ui-money [value]="data().expenses.total" [unit]="t('transparency.currency')" />
              </p>
            </div>
            <ui-share-bars
              series="navy"
              [unit]="t('transparency.currency')"
              [empty]="t('transparency.empty')"
              [lines]="expenseLines()"
            />
          </section>

          <p
            id="transparency-remaining"
            class="order-5 rounded-[18px] bg-success-bg p-5 text-[16px] leading-relaxed text-success lg:order-none"
          >
            @if (data().remaining > 0) {
              <strong
                ><ui-money [value]="data().remaining" [unit]="t('transparency.currency')"
              /></strong>
              {{ texts().remaining }}
            } @else {
              {{ texts().remainingNone }}
            }
          </p>

          <p
            id="transparency-published"
            class="order-8 text-[14px] leading-relaxed text-gray lg:order-none"
          >
            @if (data().publishedOn; as date) {
              {{ t('transparency.publishedOn', { date: formatDate(date) }) }}
            }
            {{ t('transparency.privacy') }}
          </p>
        </div>
      </div>
    </section>
  `,
})
export class TransparencySection {
  readonly data = input.required<PublicTransparency>();
  readonly lang = input.required<Language>();
  /** 1 sur la page « Transparence », 2 dans la page d'accueil. */
  readonly level = input<1 | 2>(2);
  /** Demande d'impression (page « Transparence ») : le navigateur imprime ou enregistre en PDF. */
  readonly print = output<void>();

  protected readonly titleClass =
    'text-[28px] leading-snug font-bold text-ink text-balance lg:text-[40px] lg:leading-tight ltr:font-heading ltr:font-extrabold';
  protected readonly home = computed(() => `/${this.lang()}`);
  protected readonly expenseLines = computed<UiShareLine[]>(() => this.data().expenses.parts);
  /** Accord du nombre de dons : cinq formes en arabe, singulier et pluriel en français (FR-014). */
  protected readonly donationForm = computed(() => {
    const form = new Intl.PluralRules(this.lang()).select(this.data().donationCount);
    return form === 'zero' ? 'other' : form;
  });
  protected readonly yearLabel = computed(() => isolateYears(this.data().label, this.lang()));

  /** Textes du bilan, exercices protégés de l'inversion en arabe. */
  protected readonly texts = computed(() => {
    const { texts } = this.data();
    const lang = this.lang();
    return {
      intro: isolateYears(texts.intro, lang),
      directShare: isolateYears(texts.directShare, lang),
      remaining: isolateYears(texts.remaining, lang),
      remainingNone: isolateYears(texts.remainingNone, lang),
    };
  });

  protected formatDate(iso: string): string {
    return formatNewsDate(iso, this.lang());
  }
}
