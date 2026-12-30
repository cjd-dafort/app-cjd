import { Component, computed, input, output } from '@angular/core';
import { UiDueStatusPill, UiIcon, UiMonthState } from 'ui';
import { DueLine, MONTHS, formatMru, isBehind, AMOUNT_PLACEHOLDER } from './dues.models';

const MONTH_STATES: Record<UiMonthState, { text: string; classes: string }> = {
  PAID: { text: 'payé', classes: 'bg-success-bg text-success' },
  PARTIAL: { text: 'partiel', classes: 'bg-warning-bg text-warning' },
  DUE: { text: 'dû', classes: 'bg-error-bg text-error' },
  UPCOMING: { text: 'à venir', classes: 'bg-sand text-gray' },
  EXEMPT: { text: 'exempté', classes: 'bg-neutral-bg text-gray' },
  NOT_OWED: { text: 'non dû', classes: 'bg-neutral-bg text-gray' },
};

/**
 * Cotisation du membre ouvert à côté de la liste (BO-PC-Cotisations) : reste dû, douze mois, barème, « Relancer » et
 * « Encaisser ».
 */
@Component({
  selector: 'bo-due-sheet',
  imports: [UiDueStatusPill, UiIcon],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <div class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-[18px] py-3.5">
      <p class="flex items-center justify-between gap-3">
        <strong class="text-[20px] font-bold tabular-nums">{{
          line().status === 'UNKNOWN_AMOUNT'
            ? placeholder
            : line().remainingDue
              ? formatMru(line().remainingDue) + ' dus'
              : 'Rien à payer'
        }}</strong>
        <ui-due-status [status]="line().status" />
      </p>
      <ul class="grid grid-cols-3 gap-2" aria-label="Mois de l’exercice">
        @for (m of months(); track $index) {
          <li
            class="flex min-h-[52px] flex-col justify-center rounded-field px-2.5"
            [class]="m.classes"
          >
            <span class="text-[14px] font-semibold">{{ m.label }}</span>
            <span class="text-[12.5px]">{{ m.text }}</span>
          </li>
        }
      </ul>
      @if (line().monthly !== null) {
        <p class="text-[13px] text-gray">
          Barème : {{ formatMru(line().monthly!) }} par mois, à confirmer.
        </p>
      }
    </div>
    @if (line().status !== 'EXEMPT') {
      <div class="flex shrink-0 flex-col gap-2 border-t border-line-soft px-[18px] py-3">
        <div class="grid auto-cols-fr grid-flow-col gap-2">
          @if (behind()) {
            <button
              id="sheet-remind"
              type="button"
              class="flex min-h-11 items-center justify-center gap-2 rounded-field border-[1.5px] border-line bg-white font-medium text-navy disabled:text-gray"
              [disabled]="!line().phone"
              [attr.aria-describedby]="line().phone ? null : 'sheet-no-remind'"
              (click)="remind.emit()"
            >
              <ui-icon name="whatsapp" [size]="17" />Relancer
            </button>
          }
          <button
            id="sheet-pay"
            type="button"
            class="flex min-h-11 items-center justify-center rounded-field"
            [class]="
              advance()
                ? 'border-[1.5px] border-line bg-white font-medium text-navy'
                : 'bg-gold font-bold text-navy'
            "
            (click)="pay.emit()"
          >
            {{ advance() ? 'Encaisser d’avance' : 'Encaisser' }}
          </button>
        </div>
        @if (behind() && !line().phone) {
          <p id="sheet-no-remind" class="text-[13px] text-gray">
            Aucun téléphone sur la fiche : relance impossible.
          </p>
        }
      </div>
    }
  `,
})
export class DueSheet {
  readonly line = input.required<DueLine>();
  readonly pay = output<void>();
  readonly remind = output<void>();

  protected readonly formatMru = formatMru;
  protected readonly placeholder = AMOUNT_PLACEHOLDER;
  /** « D'avance » seulement quand tout est payé, pas quand le montant est à confirmer. */
  protected readonly advance = computed(
    () => !this.line().remainingDue && this.line().status !== 'UNKNOWN_AMOUNT',
  );
  protected readonly behind = computed(() => isBehind(this.line().status));
  protected readonly months = computed(() =>
    this.line().months.map((month, i) => ({ label: MONTHS[i], ...MONTH_STATES[month.state] })),
  );
}
