import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UiAvatar, UiDueStatusPill, UiIcon, UiMonthCell } from 'ui';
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
  STATUS_TONES,
  isBehind,
  lineDetail,
  monthList,
  reminderDate,
} from '../dues/dues.models';
import { MemberCard } from '../cards/cards.models';
import { CardsService } from '../cards/cards.service';
import { DuesService } from '../dues/dues.service';
import { NO_PHONE, sendReceipt } from '../dues/whatsapp';
import { MemberForm } from './member-form';
import { PayStep } from '../dues/pay-step';
import { RemindStep } from '../dues/remind-step';
import { DueStep } from '../dues/step-queue';
import { HasUnsavedChanges } from '../../shared/unsaved-changes';
import { UndoToast } from '../../shared/undo-toast';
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
    NgTemplateOutlet,
    PayStep,
    RemindStep,
    RouterLink,
    UiAvatar,
    UiDueStatusPill,
    UiIcon,
    UiMonthCell,
  ],
  templateUrl: './member-detail.html',
})
export class MemberDetail implements HasUnsavedChanges {
  private readonly service = inject(DuesService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly toast = inject(UndoToast);
  protected readonly session = inject(SessionService);

  private readonly cards = inject(CardsService);
  protected readonly view = inject(MembersView, { optional: true });

  readonly id = input.required<string>();
  readonly card = signal<MemberCard | null>(null);
  private readonly form = viewChild(MemberForm);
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
  protected readonly reminderDate = reminderDate;

  /** État de la carte (SPEC 021), tel qu'affiché sur la fiche. */
  protected readonly cardLabel = computed(() => {
    const c = this.card();
    if (!c) {
      // Pas encore lue, ou lecture en échec : le lien vers la carte reste disponible.
      return 'Voir la carte';
    }
    if (c.activeCard) {
      return 'Active';
    }
    if (c.history.some((h) => h.status === 'REVOKED')) {
      return 'Révoquée';
    }
    return c.eligibility.eligible ? 'À générer' : 'Bloquée tant que non à jour';
  });

  protected readonly cardClasses = computed(() => {
    switch (this.cardLabel()) {
      case 'Active':
        return 'bg-success-bg text-success';
      case 'Révoquée':
        return 'bg-error-bg text-error';
      default:
        return 'bg-neutral-bg text-neutral';
    }
  });

  /** Couleur de la pastille à initiales : statut de cotisation, comme dans la liste. */
  protected readonly tone = computed(() => {
    const line = this.current();
    return line ? STATUS_TONES[line.status] : 'neutral';
  });

  /** Panneau PC : « doit sept. et oct. · 1 000 MRU » après le statut ; rien si le montant est à confirmer. */
  protected readonly panelDetail = computed(() => {
    const line = this.current();
    if (!line || line.status === 'UNKNOWN_AMOUNT') {
      return null;
    }
    const text = lineDetail(line);
    return text[0].toLowerCase() + text.slice(1);
  });

  /** Étape ouverte à la place de la fiche, sur grand écran (SPEC 014.4). */
  protected readonly step = computed(() => {
    const queue = this.view?.queue;
    return this.view?.split() && queue?.current() === this.id() ? queue.step() : null;
  });

  hasUnsavedChanges(): boolean {
    return this.form()?.hasUnsavedChanges() ?? false;
  }

  readonly hasPayments = computed(() => (this.member()?.history.length ?? 0) > 0);

  /** Fiche demandée en dernier, numéro de la dernière lecture : une réponse périmée est ignorée. */
  private shownId: string | null = null;
  private loadSequence = 0;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      // Fiche fermée : la file ne doit pas revenir à sa réouverture.
      this.view?.queue.stop();
    });
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  /** Vrai quand la réponse attendue pour `id` ne concerne plus la fiche à l'écran. */
  private left(id: string): boolean {
    return this.destroyed || this.id() !== id;
  }

  /** Autre membre : rien de la fiche précédente (données, saisies, confirmations) ne doit rester. */
  private reset(): void {
    this.member.set(null);
    this.current.set(null);
    this.card.set(null);
    this.message.set(null);
    this.error.set(null);
    this.busy.set(false);
    this.exceptionAmount.set(null);
    this.exceptionReason.set('');
    this.cancelling.set(null);
    this.cancelReason.set('');
    this.deleteDialog().close();
    this.anonymizeDialog().close();
  }

  private async load(id: string): Promise<void> {
    const opening = this.shownId !== id;
    // Autre membre que celui de la file (ligne cliquée) : la file est abandonnée.
    if (opening && this.view?.queue.current() !== id) {
      this.view?.queue.stop();
    }
    if (opening && this.shownId !== null) {
      this.reset();
    }
    this.shownId = id;
    const sequence = ++this.loadSequence;
    const stale = () => sequence !== this.loadSequence || this.left(id);
    try {
      const [member, overview] = await Promise.all([
        this.service.member(id),
        this.service.overview(this.year),
      ]);
      if (stale()) {
        return;
      }
      this.member.set(member);
      this.current.set(overview.lines.find((l) => l.memberId === id) ?? null);
      this.error.set(null);
      if (this.view?.added) {
        this.message.set(`Membre ajouté : ${this.view.added}`);
        this.view.added = null;
      }
      // Pendant une étape, c'est son titre qui prend le focus.
      if (opening && !this.step()) {
        this.focusHeading();
      }
      // La carte dépend de la cotisation : relue avec la fiche ; son échec ne masque pas la fiche.
      const card = await this.cards.memberCard(id).catch(() => null);
      if (!stale()) {
        this.card.set(card);
      }
    } catch (error) {
      if (!stale()) {
        this.error.set(cashError(error));
      }
    }
  }

  private focusHeading(): void {
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }

  private async run(action: () => Promise<unknown>, done: string): Promise<void> {
    const id = this.id();
    this.busy.set(true);
    try {
      await action();
      this.view?.changed();
      if (!this.left(id)) {
        this.message.set(done);
        await this.load(id);
      }
    } catch (error) {
      if (!this.left(id)) {
        this.error.set(cashError(error));
      }
    } finally {
      if (!this.left(id)) {
        this.busy.set(false);
      }
    }
  }

  protected async formSaved(undo: (() => Promise<unknown>) | null): Promise<void> {
    const id = this.id();
    this.message.set(null);
    this.toast.show('Fiche enregistrée', undo ? () => void this.restore(id, undo) : undefined);
    this.view?.changed();
    await this.load(id);
    if (!this.left(id)) {
      this.focusHeading();
    }
  }

  private async restore(id: string, undo: () => Promise<unknown>): Promise<void> {
    if (!this.left(id) && this.hasUnsavedChanges()) {
      this.toast.fail('Annulation impossible : la fiche est de nouveau en cours de saisie.');
      return;
    }
    try {
      await undo();
      this.view?.changed();
      this.toast.show('Modification annulée');
      if (!this.left(id)) {
        await this.load(id);
      }
    } catch (error) {
      this.toast.fail(cashError(error));
    }
  }

  protected startStep(step: DueStep): void {
    this.view?.queue.start(step, [this.id()]);
  }

  /** Cotisation encaissée ou relance notée : la liste et la fiche sont relues. */
  protected readonly reread = () => {
    this.view?.changed();
    if (!this.destroyed) {
      void this.load(this.id());
    }
  };

  /** Membre suivant de la sélection ; à la fin, la fiche reste ouverte. */
  protected advance(): void {
    const queue = this.view?.queue;
    const next = queue?.next();
    if (next) {
      void this.router.navigate(['/members', next]).then((moved) => {
        if (moved === false) {
          // La fiche reste : la file est abandonnée, pas ramenée sur un membre déjà traité.
          queue!.stop();
        }
      });
    } else {
      this.focusHeading();
    }
  }

  protected leaveStep(): void {
    this.view?.queue.stop();
    this.focusHeading();
  }

  protected completeCategory(): void {
    this.document.getElementById('member-category')?.focus();
  }

  protected askDelete(): void {
    this.deleteDialog().open();
  }

  protected async confirmDelete(): Promise<void> {
    this.deleteDialog().close();
    const id = this.id();
    try {
      await this.service.deleteMember(id);
      this.form()?.form.markAsPristine();
      this.view?.changed();
      if (!this.left(id)) {
        this.view?.forget();
        await this.router.navigate(['/members']);
      }
    } catch (error) {
      if (!this.left(id)) {
        this.error.set(cashError(error));
      }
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
    const id = this.id();
    try {
      const data = await this.service.exportMember(id);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `membre-${data.id}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      if (!this.left(id)) {
        this.error.set(cashError(error));
      }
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
    const id = this.id();
    this.error.set(null);
    try {
      if (!(await open()) && !this.left(id)) {
        this.error.set(NO_PHONE);
      }
    } catch (error) {
      if (!this.left(id)) {
        this.error.set(cashError(error));
      }
    }
  }

  protected sendReceipt(payment: MemberPayment): void {
    const { id, receiptNumber } = payment;
    if (receiptNumber) {
      void this.whatsapp(() => sendReceipt(this.document, this.service, { id, receiptNumber }));
    }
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
