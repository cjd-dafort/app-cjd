import {
  Component,
  DOCUMENT,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiDueStatusPill, UiIcon } from 'ui';
import { wideScreen } from '../../shared/wide-screen';
import { cashError } from '../cash/cash.service';
import {
  LANGUAGE_LABELS,
  RecordedPayment,
  dueSituation,
  formatMru,
  lineDetail,
  periodLabel,
} from './dues.models';
import { DuesService } from './dues.service';
import { NO_PHONE, sendReceipt } from './whatsapp';

/**
 * « Cotisation encaissée » (SPEC 022, US2-4, US2-7, US2-8 ; planches BO-*-Encaissement) : recette créée, nouveau statut,
 * reçu numéroté en PDF et envoi sur WhatsApp par la personne elle-même.
 */
@Component({
  selector: 'bo-payment-receipt',
  imports: [RouterLink, UiDueStatusPill, UiIcon],
  templateUrl: './payment-receipt.html',
})
export class PaymentReceipt {
  private readonly service = inject(DuesService);
  private readonly document = inject(DOCUMENT);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly recorded = input.required<RecordedPayment>();
  readonly fiscalYear = input.required<number>();
  /** Interrupteur « Envoyer le reçu sur WhatsApp » : met le bouton en avant, n'envoie rien. */
  readonly whatsapp = input(true);
  readonly another = output<void>();

  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  protected readonly wide = wideScreen();
  protected readonly situation = computed(() => dueSituation(this.recorded().line, []));

  protected readonly formatMru = formatMru;
  protected readonly detail = lineDetail;
  protected readonly periods = computed(() =>
    periodLabel(
      this.recorded().months.map((part) => part.month),
      this.fiscalYear(),
    ),
  );
  protected readonly language = computed(() =>
    LANGUAGE_LABELS[this.recorded().line.preferredLanguage].toLowerCase(),
  );
  protected readonly receiptUrl = computed(() => this.service.receiptUrl(this.recorded().id));

  /** L'écran a changé : le titre reçoit le focus pour être annoncé. */
  ngAfterViewInit(): void {
    this.heading().nativeElement.focus();
  }

  protected async send(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      if (!(await sendReceipt(this.document, this.service, this.recorded()))) {
        this.error.set(NO_PHONE);
      }
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
