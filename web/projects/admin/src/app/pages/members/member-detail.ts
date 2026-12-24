import {
  Component,
  DOCUMENT,
  ElementRef,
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
import { UiAvatar, UiDueStatusPill, UiMonthCell } from 'ui';
import { SessionService } from '../../auth/session.service';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { cashError } from '../cash/cash.service';
import {
  DueLine,
  MemberDetail as Detail,
  MemberPayment,
  currentFiscalYear,
  formatMru,
  initials,
  MONTHS,
  isBehind,
  lineDetail,
  monthList,
} from '../dues/dues.models';
import { MemberCard } from '../cards/cards.models';
import { CardsService } from '../cards/cards.service';
import { DuesService } from '../dues/dues.service';
import { NO_PHONE, openWhatsapp, sendReceipt } from '../dues/whatsapp';
import { MemberForm } from './member-form';
import { MembersView } from './members-view';

/**
 * Fiche d'un membre (SPEC 014 ; SPEC 014.1, planches BO-Mobile-Membre et BO-PC-Registre) : numéro, cotisation et
 * carte, « Encaisser » et « Relancer », informations modifiables sur place, puis détail de la cotisation (SPEC 022),
 * historique des paiements, export des données, anonymisation et suppression.
 */
@Component({
  selector: 'bo-member-detail',
  imports: [
    BoConfirmDialog,
    FormsModule,
    MemberForm,
    RouterLink,
    UiAvatar,
    UiDueStatusPill,
    UiMonthCell,
  ],
  templateUrl: './member-detail.html',
})
export class MemberDetail {
  private readonly service = inject(DuesService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly session = inject(SessionService);

  private readonly cards = inject(CardsService);
  protected readonly view = inject(MembersView, { optional: true });

  readonly id = input.required<string>();
  readonly card = signal<MemberCard | null>(null);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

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
  protected readonly initials = initials;
  protected readonly months = MONTHS;
  protected readonly detail = lineDetail;
  protected readonly behind = isBehind;

  /** État de la carte (SPEC 021), tel qu'affiché sur la fiche. */
  protected readonly cardLabel = computed(() => {
    const c = this.card();
    if (!c) {
      return '—';
    }
    if (c.activeCard) {
      return 'Active';
    }
    if (c.history.some((h) => h.status === 'REVOKED')) {
      return 'Révoquée';
    }
    return c.eligibility.eligible ? 'À générer' : 'Bloquée tant que non à jour';
  });

  /** « septembre 2025 ». */
  protected readonly since = computed(() => {
    const joined = this.member()?.joinedOn;
    return joined
      ? new Intl.DateTimeFormat('fr-FR', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(joined))
      : '';
  });

  readonly hasPayments = computed(() => (this.member()?.history.length ?? 0) > 0);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    if (this.member() && this.member()!.id !== id) {
      this.member.set(null);
      this.card.set(null);
      this.message.set(null);
    }
    try {
      const [member, overview] = await Promise.all([
        this.service.member(id),
        this.service.overview(this.year),
      ]);
      this.member.set(member);
      this.current.set(overview.lines.find((l) => l.memberId === id) ?? null);
      this.error.set(null);
      // La carte dépend de la cotisation : relue avec la fiche ; son échec ne masque pas la fiche.
      this.card.set(await this.cards.memberCard(id).catch(() => null));
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  private async run(action: () => Promise<unknown>, done: string): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.message.set(done);
      this.view?.changed();
      await this.load(this.id());
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async formSaved(): Promise<void> {
    this.message.set('Fiche enregistrée.');
    this.view?.changed();
    await this.load(this.id());
    this.heading()?.nativeElement.focus();
  }

  protected completeCategory(): void {
    this.document.getElementById('member-category')?.focus();
  }

  protected askDelete(): void {
    this.deleteDialog().open();
  }

  protected async confirmDelete(): Promise<void> {
    this.deleteDialog().close();
    try {
      await this.service.deleteMember(this.id());
      this.view?.changed();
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
