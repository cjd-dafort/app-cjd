import {
  Component,
  DOCUMENT,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UiDueStatusPill, UiMonthCell } from 'ui';
import { SessionService } from '../../auth/session.service';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { cashError } from '../cash/cash.service';
import {
  DueLine,
  CATEGORY_LABELS,
  LANGUAGE_LABELS,
  MemberDetail as Detail,
  MemberPayment,
  currentFiscalYear,
  formatMru,
  formatPhone,
  MONTHS,
  isBehind,
  lineDetail,
  monthList,
} from '../dues/dues.models';
import { DuesService } from '../dues/dues.service';
import { NO_PHONE, openWhatsapp, sendReceipt } from '../dues/whatsapp';

/**
 * Fiche d'un membre (US1, US2-3, US3, US5, FR-007) : coordonnées, cotisation de l'exercice (exception motivée,
 * encaissement), historique des paiements avec lien vers la caisse, passage « Ancien », suppression (sans paiement),
 * export et anonymisation (administrateur). Téléphone : plein écran ; ordinateur : deux colonnes.
 */
@Component({
  selector: 'bo-member-detail',
  imports: [BoConfirmDialog, FormsModule, RouterLink, UiDueStatusPill, UiMonthCell],
  templateUrl: './member-detail.html',
})
export class MemberDetail {
  private readonly service = inject(DuesService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly session = inject(SessionService);

  readonly id = input.required<string>();

  readonly member = signal<Detail | null>(null);
  readonly current = signal<DueLine | null>(null);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly busy = signal(false);
  readonly cancelling = signal<MemberPayment | null>(null);
  readonly cancelReason = signal('');
  readonly exceptionAmount = signal<number | null>(null);
  readonly exceptionReason = signal('');

  private readonly deleteDialog = viewChild.required<BoConfirmDialog>('deleteDialog');
  private readonly anonymizeDialog = viewChild.required<BoConfirmDialog>('anonymizeDialog');

  protected readonly year = currentFiscalYear();
  protected readonly yearLabel = `${this.year}-${this.year + 1}`;
  protected readonly formatMru = formatMru;
  protected readonly formatPhone = formatPhone;
  protected readonly months = MONTHS;
  protected readonly detail = lineDetail;
  protected readonly behind = isBehind;
  protected readonly languageLabels = LANGUAGE_LABELS;
  protected readonly categoryLabels = CATEGORY_LABELS;

  readonly hasPayments = computed(() => (this.member()?.history.length ?? 0) > 0);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    try {
      const [member, overview] = await Promise.all([
        this.service.member(id),
        this.service.overview(this.year),
      ]);
      this.member.set(member);
      this.current.set(overview.lines.find((l) => l.memberId === id) ?? null);
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  private async run(action: () => Promise<unknown>, done: string): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.message.set(done);
      await this.load(this.id());
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected toggleFormer(): void {
    const m = this.member();
    if (!m) {
      return;
    }
    const status = m.status === 'ACTIVE' ? 'FORMER' : 'ACTIVE';
    void this.run(
      () =>
        this.service.updateMember(m.id, {
          name: m.name,
          phone: m.phone ?? '',
          email: m.email,
          category: m.category,
          joinedOn: m.joinedOn,
          notes: m.notes,
          status,
          version: m.version,
          confirmedWarnings: ['DUPLICATE_CONTACT'],
        }),
      status === 'FORMER' ? 'Membre passé « Ancien ».' : 'Membre réactivé.',
    );
  }

  protected askDelete(): void {
    this.deleteDialog().open();
  }

  protected async confirmDelete(): Promise<void> {
    this.deleteDialog().close();
    try {
      await this.service.deleteMember(this.id());
      await this.router.navigate(['/members']);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected askAnonymize(): void {
    this.anonymizeDialog().open();
  }

  protected confirmAnonymize(): void {
    this.anonymizeDialog().close();
    void this.run(() => this.service.anonymize(this.id()), 'Membre anonymisé.');
  }

  /** Données du membre (droit d'accès) : fichier JSON téléchargé, export inscrit au journal. */
  protected async exportData(): Promise<void> {
    try {
      const data = await this.service.exportMember(this.id());
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `membre-${data.id}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected saveException(event: Event): void {
    event.preventDefault();
    const amount = this.exceptionAmount();
    if (amount === null || amount < 1 || !Number.isInteger(amount)) {
      this.error.set(
        'Le montant doit être un nombre entier de MRU supérieur à 0. Pour ne rien faire payer, cochez « Exempté » sur la fiche.',
      );
      return;
    }
    if (!this.exceptionReason().trim()) {
      this.error.set('Indiquez le motif de la mensualité particulière');
      return;
    }
    void this.run(
      () => this.service.setException(this.id(), this.year, amount, this.exceptionReason()),
      'Mensualité particulière enregistrée.',
    );
  }

  protected clearException(): void {
    void this.run(() => this.service.clearException(this.id(), this.year), 'Retour au barème.');
  }

  protected receiptUrl(payment: MemberPayment): string {
    return this.service.receiptUrl(payment.id);
  }

  /** Mois couverts par un paiement : « sept. et oct. ». */
  protected covered(payment: MemberPayment): string {
    return monthList(payment.months.map((part) => part.month));
  }

  private async whatsapp(open: () => Promise<boolean>): Promise<void> {
    this.error.set(null);
    try {
      if (!(await open())) {
        this.error.set(NO_PHONE);
      }
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected sendReceipt(payment: MemberPayment): void {
    const { id, receiptNumber } = payment;
    if (receiptNumber) {
      void this.whatsapp(() => sendReceipt(this.document, this.service, { id, receiptNumber }));
    }
  }

  /** Relance (US5) : message de l'API, relu puis envoyé par la personne. */
  protected remind(): void {
    void this.whatsapp(() =>
      openWhatsapp(this.document, () => this.service.reminder(this.id(), this.year)),
    );
  }

  protected confirmCancel(event: Event): void {
    event.preventDefault();
    const payment = this.cancelling();
    if (!payment || !this.cancelReason().trim()) {
      this.error.set('Indiquez le motif de l’annulation');
      return;
    }
    this.cancelling.set(null);
    void this.run(
      () => this.service.cancelPayment(payment.id, this.cancelReason()),
      'Paiement annulé : la contre-passation est en caisse.',
    );
  }
}
