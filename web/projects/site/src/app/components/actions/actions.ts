import { Component, computed, effect, input, signal, untracked } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiImage, UiSegmentedTabs, UiTab } from 'ui';
import { ActionCard, ActionsDisplay } from '../../actions/actions.models';
import { Language } from '../../language';

/**
 * Section « Nos actions, année par année » de la page d'accueil (maquettes `Main`, `Desktop`, `Mobile-AR`,
 * `Desktop-AR`) : onglets d'années scolaires (la plus récente ouverte), cartes avec photo, « lieu · date », titre,
 * description, puis les résultats ou, à défaut, la mention courte. L'action mise en avant ouvre son année en grand
 * format (spec § Hypothèses : pas de maquette). Aucune action publiée : un repère, rien d'inventé.
 */
@Component({
  selector: 'cjd-actions',
  imports: [TranslocoDirective, UiImage, UiSegmentedTabs],
  template: `
    <section
      *transloco="let t"
      id="actions"
      aria-labelledby="actions-title"
      class="scroll-mt-16 border-t border-line bg-sand px-5 pt-10 pb-8 lg:px-[120px] lg:pt-18 lg:pb-10"
    >
      <div class="mx-auto flex max-w-7xl flex-col gap-5 lg:gap-9">
        <div class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <h2
            id="actions-title"
            class="text-[28px] leading-snug font-bold text-ink lg:text-[48px] lg:leading-tight ltr:font-heading ltr:text-[31px] ltr:font-extrabold ltr:lg:text-[48px]"
          >
            {{ t('actions.title') }}
          </h2>
          @if (tabs().length > 1) {
            <ui-segmented-tabs
              class="lg:w-[340px]"
              [label]="t('actions.yearsLabel')"
              idPrefix="actions-year"
              [tabs]="tabs()"
              [(selected)]="selected"
              [panelFor]="panelOf"
            />
          }
        </div>

        @if (year(); as y) {
          <div
            id="actions-panel"
            [attr.role]="tabs().length > 1 ? 'tabpanel' : null"
            [attr.aria-labelledby]="tabs().length > 1 ? 'actions-year-' + y.schoolYear : null"
            class="grid grid-cols-1 gap-4.5 lg:grid-cols-3 lg:gap-6"
          >
            @for (card of y.actions; track card.id) {
              <article
                class="flex flex-col overflow-hidden rounded-[20px] bg-white lg:rounded-[22px]"
                [class]="card.featured ? 'lg:col-span-3 lg:grid lg:grid-cols-2' : ''"
                [attr.data-featured]="card.featured ? '' : null"
              >
                @if (card.photo; as photo) {
                  <ui-image
                    [image]="photo"
                    [sizes]="
                      card.featured
                        ? '(max-width: 1024px) 100vw, 600px'
                        : '(max-width: 1024px) 100vw, 400px'
                    "
                    [labelDescriptionMissing]="t('image.descriptionMissing')"
                  />
                }
                <div class="flex grow flex-col gap-2 p-4.5 pb-5 lg:gap-2.5 lg:p-6">
                  <p class="text-sm font-medium text-blue">{{ where(card) }}</p>
                  <h3
                    class="text-[21px] leading-tight font-bold text-ink lg:text-[23px] ltr:font-heading ltr:font-extrabold"
                    [class]="card.featured ? 'lg:text-[30px]' : ''"
                  >
                    {{ card.title }}
                  </h3>
                  @if (card.description) {
                    <p class="text-base leading-relaxed text-gray">{{ card.description }}</p>
                  }
                  @if (card.results.length > 0) {
                    <dl
                      class="mt-2 grid grid-cols-3 gap-3 border-t border-line-soft pt-3.5 lg:mt-auto lg:pt-4"
                      [attr.aria-label]="t('actions.resultsLabel')"
                    >
                      @for (r of card.results; track $index) {
                        <div class="flex flex-col-reverse gap-0.5 lg:gap-1">
                          <dt class="text-sm leading-snug text-gray">{{ r.label }}</dt>
                          <dd
                            dir="ltr"
                            aria-hidden="true"
                            class="font-heading text-[28px] leading-none font-extrabold text-navy tabular-nums lg:text-[32px]"
                          >
                            {{ r.admitted === r.total ? r.admitted : r.admitted + ' / ' + r.total }}
                          </dd>
                          <dd class="sr-only">
                            {{
                              r.admitted === r.total
                                ? r.admitted
                                : t('findings.outOf', { admitted: r.admitted, total: r.total })
                            }}
                          </dd>
                        </div>
                      }
                    </dl>
                  } @else if (card.shortNote) {
                    <p
                      class="mt-1.5 flex items-center gap-2 text-[15px] font-medium text-navy lg:mt-auto lg:pt-3"
                    >
                      <span aria-hidden="true" class="size-2 shrink-0 bg-gold"></span
                      >{{ card.shortNote }}
                    </p>
                  }
                </div>
              </article>
            }
          </div>
        } @else {
          <p id="actions-placeholder" class="text-gray">{{ t('actions.placeholder') }}</p>
        }
      </div>
    </section>
  `,
})
export class Actions {
  readonly actions = input.required<ActionsDisplay>();
  readonly lang = input.required<Language>();

  /** Année ouverte : la plus récente par défaut. */
  readonly selected = signal('');
  protected readonly panelOf = () => 'actions-panel';

  protected readonly tabs = computed<UiTab[]>(() =>
    this.actions().years.map((y) => ({ value: String(y.schoolYear), label: y.label })),
  );

  protected readonly year = computed(
    () =>
      this.actions().years.find((y) => String(y.schoolYear) === this.selected()) ??
      this.actions().years[0] ??
      null,
  );

  private readonly format = computed(
    () =>
      new Intl.DateTimeFormat(this.lang() === 'ar' ? 'ar' : 'fr', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        numberingSystem: 'latn',
        timeZone: 'UTC',
      }),
  );

  constructor() {
    effect(() => {
      const first = this.actions().years[0];
      untracked(() => this.selected.set(first ? String(first.schoolYear) : ''));
    });
  }

  /** « Dafort · 4 juillet 2026 » ; sans lieu, la date seule. */
  protected where(card: ActionCard): string {
    const date = this.format().format(new Date(`${card.date}T00:00:00Z`));
    return card.place ? `${card.place} · ${date}` : date;
  }
}
