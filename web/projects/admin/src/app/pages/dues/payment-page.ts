import {
  Component,
  DOCUMENT,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAvatar, UiChoiceChips, UiIcon, UiMonthPicker } from 'ui';
import { SessionService } from '../../auth/session.service';
import { wideScreen } from '../../shared/wide-screen';
import { problemOf } from '../../shared/api-errors';
import { Account } from '../cash/cash.models';
import { CashService, cashError, fieldErrors } from '../cash/cash.service';
import {
  AMOUNT_PLACEHOLDER,
  CATEGORY_LABELS,
  DUE_STATUS_LABELS,
  DueLine,
  DueOverview,
  LANGUAGE_LABELS,
  MONTHS,
  MONTH_NAMES,
  RecordedPayment,
  STATUS_TONES,
  currentFiscalYear,
  dueFor,
  dueSituation,
  formatMru,
  initials,
  isBehind,
  lineDetail,
  matches,
  parseAmount,
  partialNotice,
  periodLabel,
  todayIso,
} from './dues.models';
import { DuesService } from './dues.service';
import { PaymentReceipt } from './payment-receipt';
import { NO_PHONE, PopupBlockedError, openWhatsapp, sendReceipt } from './whatsapp';

const POPUP_BLOCKED = 'La fenêtre de WhatsApp a été bloquée : le reçu n’est pas parti.';

/** Membres montrés d'un coup, au téléphone et sur ordinateur : au-delà, la recherche. */
const SHOWN = 6;
const SHOWN_WIDE = 7;
const FIELDS = ['member', 'months', 'amount', 'accountId', 'paidOn', 'note'] as const;

/**
 * Encaisser une cotisation (SPEC 022, US2 ; planches BO-Mobile-Encaissement et BO-PC-Encaissement) : le membre, les mois
 * payés, le montant reçu. Les mois dus sont cochés d'avance ; un montant plus petit est annoncé comme partiel, un montant
 * trop grand est refusé. Si la situation a changé entre-temps (409 `DUES_CHANGED`), l'écran reprend la situation à jour.
 */
@Component({
  selector: 'bo-payment-page',
  imports: [PaymentReceipt, RouterLink, UiAvatar, UiChoiceChips, UiIcon, UiMonthPicker],
  templateUrl: './payment-page.html',
})
export class PaymentPage {
  private readonly dues = inject(DuesService);
  private readonly cash = inject(CashService);
  protected readonly session = inject(SessionService);
  protected readonly wide = wideScreen();
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  /** Ordinateur : le reçu est-il parti vers WhatsApp, et sinon pourquoi. */
  protected readonly sent = signal(false);
  protected readonly sendFailure = signal<string | null>(null);

  /** Membre et exercice ouverts depuis le suivi ou la fiche (`?member=…&year=2026`). */
  readonly member = input<string | undefined>(undefined);
  readonly year = input<string | undefined>(undefined);
  /** Membres en retard choisis dans le registre (`?members=a,b`), encaissés l'un après l'autre (SPEC 014.1). */
  readonly members = input<string | undefined>(undefined);
  private queue: string[] = [];

  protected readonly years = [currentFiscalYear(), currentFiscalYear() - 1];
  protected readonly today = todayIso();
  protected readonly placeholder = AMOUNT_PLACEHOLDER;
  protected readonly formatMru = formatMru;
  protected readonly initials = initials;
  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly tone = (line: DueLine) => STATUS_TONES[line.status];

  readonly fiscalYear = signal(currentFiscalYear());
  readonly overview = signal<DueOverview | null>(null);
  readonly accounts = signal<Account[] | null>(null);
  readonly query = signal('');
  readonly memberId = signal<string | null>(null);
  readonly months = signal<readonly number[]>([]);
  readonly amount = signal('');
  readonly accountId = signal<string | null>(null);
  readonly paidOn = signal(todayIso());
  readonly note = signal('');
  readonly whatsapp = signal(true);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly recorded = signal<RecordedPayment | null>(null);

  readonly line = computed(
    () => this.overview()?.lines.find((l) => l.memberId === this.memberId()) ?? null,
  );
  /** Membres qui peuvent payer : les exemptés ne sont pas proposés. */
  private readonly payable = computed(
    () => this.overview()?.lines.filter((l) => l.status !== 'EXEMPT') ?? [],
  );
  private readonly found = computed(() => {
    const query = this.query().trim();
    if (query) {
      return this.payable().filter((l) => matches(l, query));
    }
    const behind = this.payable().filter((l) => isBehind(l.status));
    // Sur ordinateur, tout le monde est proposé, les retards d'abord (BO-PC-Encaissement).
    return this.wide() ? [...behind, ...this.payable().filter((l) => !isBehind(l.status))] : behind;
  });
  /** Le membre choisi reste visible en tête, même hors de la recherche. */
  readonly choices = computed(() => {
    const line = this.line();
    const found = this.found();
    // Sur ordinateur, choisir ne déplace pas la ligne.
    if (this.wide() && (!line || found.slice(0, SHOWN_WIDE).includes(line))) {
      return found.slice(0, SHOWN_WIDE);
    }
    const others = found.filter((l) => l !== line);
    return (line ? [line, ...others] : others).slice(0, this.wide() ? SHOWN_WIDE : SHOWN);
  });
  protected readonly hidden = computed(
    () => this.found().filter((l) => !this.choices().some((c) => c.memberId === l.memberId)).length,
  );

  protected readonly pickable = computed(
    () =>
      this.line()?.months.map((month, i) => ({
        label: MONTHS[i],
        name: MONTH_NAMES[i],
        state: month.state,
        remaining: month.remaining.toLocaleString('fr-FR'),
        amount: this.wide() ? (month.due?.toLocaleString('fr-FR') ?? null) : null,
      })) ?? [],
  );
  /** Au moins un mois peut être payé. */
  protected readonly open = computed(
    () =>
      this.line()?.months.some((m) => ['DUE', 'PARTIAL', 'UPCOMING'].includes(m.state)) ?? false,
  );
  readonly due = computed(() => {
    const line = this.line();
    return line ? dueFor(line, this.months()) : 0;
  });
  readonly received = computed(() => parseAmount(this.amount()));
  readonly above = computed(() => this.months().length > 0 && (this.received() ?? 0) > this.due());
  protected readonly partial = computed(() => {
    const line = this.line();
    const received = this.received();
    return line && received ? partialNotice(line, this.months(), received) : null;
  });
  protected readonly periods = computed(() => periodLabel(this.months(), this.fiscalYear()));
  /** « sept., oct. » (récapitulatif de la planche PC). */
  protected readonly shortPeriods = computed(
    () =>
      [...this.months()]
        .sort((a, b) => a - b)
        .map((m) => {
          const short = MONTHS[m].toLowerCase();
          return MONTH_NAMES[m] === short || short.endsWith('.') ? short : `${short}.`;
        })
        .join(', ') || '—',
  );
  protected readonly situationOf = (done: RecordedPayment) => dueSituation(done.line, []);
  protected readonly receiptUrl = (done: RecordedPayment) => this.dues.receiptUrl(done.id);
  protected readonly accountChoices = computed(() =>
    (this.accounts() ?? []).map((a) => ({ value: a.id, label: a.name })),
  );
  protected readonly accountName = computed(
    () => this.accounts()?.find((a) => a.id === this.accountId())?.name ?? '—',
  );
  protected readonly language = computed(() =>
    LANGUAGE_LABELS[this.line()?.preferredLanguage ?? 'FR'].toLowerCase(),
  );
  protected readonly blocked = computed(
    () => !this.line() || this.months().length === 0 || !this.received() || this.above(),
  );
  /** Ce qui empêche d'encaisser, dit à côté du bouton (BO-PC-Encaissement). */
  protected readonly reason = computed(() =>
    !this.line()
      ? 'Choisissez un membre'
      : this.months().length === 0
        ? 'Choisissez une période'
        : !this.received()
          ? 'Indiquez le montant reçu'
          : this.above()
            ? 'Montant supérieur au dû'
            : null,
  );
  protected readonly after = computed(() => {
    const line = this.line();
    return line && this.months().length
      ? dueSituation(line, this.months(), this.received() ?? 0)
      : '—';
  });
  protected readonly action = computed(() =>
    !this.line()
      ? 'Choisissez un membre'
      : this.months().length === 0
        ? 'Choisissez une période'
        : `Encaisser ${formatMru(this.received() ?? 0)}`,
  );

  async ngOnInit(): Promise<void> {
    const asked = Number(this.year());
    if (this.years.includes(asked)) {
      this.fiscalYear.set(asked);
    }
    this.queue = this.members()?.split(',') ?? [];
    await Promise.all([this.load(this.member() ?? this.queue[0] ?? null), this.loadAccounts()]);
  }

  protected detail(line: DueLine): string {
    return line.status === 'UNKNOWN_AMOUNT'
      ? DUE_STATUS_LABELS.UNKNOWN_AMOUNT
      : `${DUE_STATUS_LABELS[line.status]} · ${lineDetail(line)}`;
  }

  private async load(member: string | null): Promise<void> {
    const year = this.fiscalYear();
    this.loading.set(true);
    this.overview.set(null);
    this.choose(null);
    try {
      const overview = await this.dues.overview(year);
      if (year !== this.fiscalYear()) {
        return;
      }
      this.overview.set(overview);
      const line = overview.lines.find((l) => l.memberId === member);
      if (line?.status === 'EXEMPT') {
        this.error.set(`${line.name} est exempté : aucun mois à payer.`);
      } else if (member && !line) {
        this.error.set(
          'Ce membre est « Ancien » ou introuvable : seuls les membres actifs sont proposés.',
        );
      } else {
        this.choose(line ?? null);
      }
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async loadAccounts(): Promise<void> {
    try {
      const active = (await this.cash.accounts()).accounts.filter((a) => a.active);
      this.accounts.set(active);
      // Ordinateur : « Espèces » est présélectionné (planche PC).
      const cash = this.wide() ? active.find((a) => a.type === 'CASH') : undefined;
      if (active.length === 1 || cash) {
        this.accountId.set((cash ?? active[0]).id);
      }
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected changeYear(value: string): void {
    const member = this.memberId();
    this.fiscalYear.set(Number(value));
    this.error.set(null);
    void this.load(member);
  }

  /** Choix d'un membre : ses mois dus sont cochés, le montant proposé est leur reste à payer. */
  protected choose(line: DueLine | null): void {
    this.memberId.set(line?.memberId ?? null);
    this.errors.set({});
    this.pick(line?.dueMonths ?? []);
  }

  protected pick(months: readonly number[]): void {
    this.months.set(months);
    this.amount.set(this.due() > 0 ? this.due().toLocaleString('fr-FR') : '');
    this.errors.update(({ months: _, amount: __, ...others }) => others);
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  private check(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!this.line()) {
      return { member: 'Choisissez le membre' };
    }
    if (this.months().length === 0) {
      errors['months'] = 'Choisissez au moins un mois';
    }
    if (!this.received()) {
      errors['amount'] = 'Le montant doit être un nombre entier de MRU supérieur à 0';
    } else if (this.above()) {
      errors['amount'] =
        `Le montant dépasse le dû (${formatMru(this.due())}). Ajoutez un mois payé d’avance ou corrigez le montant.`;
    }
    if (!this.accountId()) {
      errors['accountId'] = 'Choisissez le compte de trésorerie';
    }
    if (!this.paidOn()) {
      errors['paidOn'] = 'Indiquez la date du paiement';
    } else if (this.paidOn() > this.today) {
      errors['paidOn'] = 'La date ne peut pas être dans le futur';
    }
    return errors;
  }

  /** Erreur sous chaque champ, focus sur le premier. */
  private showErrors(errors: Record<string, string>): void {
    this.errors.set(errors);
    const first = FIELDS.find((name) => errors[name]);
    const target = {
      member: '#payment-search',
      months: '[id^="month-"]:not(:disabled)',
      amount: '#payment-amount',
      accountId: '[id^="payment-account-"]',
      paidOn: '#payment-paidOn',
      note: '#payment-note',
    };
    if (first) {
      document.querySelector<HTMLElement>(target[first])?.focus();
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy() || this.loading()) {
      return;
    }
    this.error.set(null);
    const errors = this.check();
    if (Object.keys(errors).length > 0) {
      this.showErrors(errors);
      return;
    }
    this.errors.set({});
    this.busy.set(true);
    try {
      const pay = () =>
        this.dues.pay(this.memberId()!, this.fiscalYear(), {
          months: [...this.months()],
          amount: this.received()!,
          expectedDue: this.due(),
          paidOn: this.paidOn(),
          accountId: this.accountId()!,
          note: this.note().trim() || null,
        });
      if (this.wide()) {
        await this.recordAndSend(pay);
      } else {
        const recorded = await pay();
        this.cash.changed();
        this.replace(recorded.line);
        this.recorded.set(recorded);
      }
    } catch (error) {
      const problem = problemOf(error);
      if (problem?.['code'] === 'DUES_CHANGED' && problem['line']) {
        this.refresh(problem['line'] as DueLine);
      } else {
        this.showErrors(fieldErrors(error));
      }
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Ordinateur (BO-PC-Encaissement) : les trois colonnes restent en place, et « Encaisser » ouvre WhatsApp sur le reçu
   * quand l'interrupteur est mis. La fenêtre s'ouvre dans le geste de la personne, avant l'enregistrement.
   */
  private async recordAndSend(pay: () => Promise<RecordedPayment>): Promise<void> {
    let recorded: RecordedPayment | null = null;
    const record = async () => (recorded = await pay());
    this.sent.set(false);
    this.sendFailure.set(null);
    if (this.whatsapp() && this.line()?.phone) {
      try {
        const opened = await openWhatsapp(
          this.document,
          async () => this.dues.receiptMessage((await record()).id),
          true,
        );
        this.sent.set(opened);
        this.sendFailure.set(opened ? null : NO_PHONE);
      } catch (error) {
        if (error instanceof PopupBlockedError) {
          // Rien n'est encore enregistré : on encaisse, et le bouton d'envoi reprendra la main.
          await record();
          this.sendFailure.set(POPUP_BLOCKED);
        } else if (recorded) {
          // Le paiement est fait : seul l'envoi a échoué.
          this.sendFailure.set(cashError(error));
        } else {
          throw error;
        }
      }
    } else {
      await record();
    }
    this.cash.changed();
    this.recorded.set(recorded);
    afterNextRender(() => this.document.getElementById('receipt-summary')?.focus(), {
      injector: this.injector,
    });
  }

  protected async send(done: RecordedPayment): Promise<void> {
    this.sendFailure.set(null);
    try {
      const opened = await sendReceipt(this.document, this.dues, done);
      this.sent.set(opened);
      this.sendFailure.set(opened ? null : NO_PHONE);
    } catch (error) {
      this.sendFailure.set(cashError(error));
    }
  }

  private replace(line: DueLine): void {
    this.overview.update(
      (o) => o && { ...o, lines: o.lines.map((l) => (l.memberId === line.memberId ? line : l)) },
    );
  }

  /** Situation à jour : les mois choisis encore à payer restent cochés, le montant est proposé de nouveau. */
  private refresh(line: DueLine): void {
    this.replace(line);
    this.pick(this.months().filter((month) => line.months[month].remaining > 0));
  }

  protected another(): void {
    this.recorded.set(null);
    this.query.set('');
    this.note.set('');
    this.paidOn.set(todayIso());
    this.error.set(null);
    this.queue = this.queue.slice(1);
    void this.load(this.queue[0] ?? null);
    // Le bouton de l'en-tête disparaît : le focus revient à la recherche.
    if (this.wide()) {
      afterNextRender(() => this.document.getElementById('payment-search')?.focus(), {
        injector: this.injector,
      });
    }
  }
}
