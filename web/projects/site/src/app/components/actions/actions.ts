import { Component, computed, effect, input, signal, untracked } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { UiActionCard, UiActionCardContent, UiSegmentedTabs, UiTab, actionWhere } from 'ui';
import { ActionCard, ActionsDisplay } from '../../actions/actions.models';
import { Language } from '../../language';

type Translate = (key: string, params?: Record<string, unknown>) => string;

/**
 * Section « Nos actions, année par année » de la page d'accueil (maquettes `Main`, `Desktop`, `Mobile-AR`,
 * `Desktop-AR`) : onglets d'années scolaires (la plus récente ouverte), cartes avec photo, « lieu · date », titre,
 * description, mention courte et chiffres. L'action mise en avant ouvre son année en grand
 * format : photo 16:9 et texte côte à côte sur ordinateur, photo au-dessus au téléphone (SPEC 008.3). Aucune action publiée : un repère, rien d'inventé.
 */
@Component({
  selector: 'cjd-actions',
  imports: [TranslocoDirective, UiActionCard, UiSegmentedTabs],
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
            class="text-[28px] leading-[1.4] font-bold text-ink lg:text-[42px] lg:leading-[1.35] ltr:font-heading ltr:text-[31px] ltr:leading-[1.1] ltr:font-extrabold ltr:lg:text-[48px] ltr:lg:leading-[1.06]"
          >
            {{ t('actions.title') }}
          </h2>
          @if (tabs().length > 1) {
            <ui-segmented-tabs
              class="lg:w-[340px] [&_[aria-selected=false]]:text-navy [&_[role=tab]]:min-h-[46px] [&_[role=tab]]:text-base [&_[role=tablist]]:gap-1.5 [&_[role=tablist]]:rounded-[14px] [&_[role=tablist]]:p-[5px]"
              tone="navy"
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
              <ui-action-card
                [class]="card.featured ? 'lg:col-span-3' : ''"
                [card]="content(card, t)"
                [figuresLabel]="t('actions.resultsLabel')"
                [labelFeatured]="t('actions.featured')"
                [labelDescriptionMissing]="t('image.descriptionMissing')"
              />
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

  constructor() {
    effect(() => {
      const first = this.actions().years[0];
      untracked(() => this.selected.set(first ? String(first.schoolYear) : ''));
    });
  }

  /** Contenu de la carte partagée avec l'aperçu du backoffice (SPEC 006.3) ; « 11 / 34 » est lu « 11 sur 34 ». */
  protected content(card: ActionCard, t: Translate): UiActionCardContent {
    return {
      where: actionWhere(card.place, card.date, this.lang()),
      title: card.title,
      description: card.description,
      shortNote: card.shortNote,
      featured: card.featured,
      photo: card.photo,
      figures: card.results.map((r) => {
        const pair = /^(\d+) \/ (\d+)$/.exec(r.value);
        return pair
          ? { ...r, spoken: t('findings.outOf', { admitted: pair[1], total: pair[2] }) }
          : r;
      }),
    };
  }
}
