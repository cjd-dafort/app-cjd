import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAmount, UiIcon, formatMru } from 'ui';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { CashCount, ClosingChecks, ClosingOverview } from './cash.models';
import { CashService, cashError } from './cash.service';
import { dayOf, monthName, monthOnly, ofMonth, shortDate } from './dates';

interface Check {
  id: string;
  ok: boolean;
  text: string;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/**
 * Contrôle de caisse et clôture du mois (SPEC 013.3, planches BO-Mobile-Cloture et BO-PC-Cloture). Le trésorier compte
 * les espèces et voit les vérifications ; seul un administrateur clôture.
 */
@Component({
  selector: 'bo-closing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, UiAmount, UiIcon, BoConfirmDialog],
  templateUrl: './closing-page.html',
})
export class ClosingPage {
  private readonly service = inject(CashService);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild(BoConfirmDialog);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  // --- 1. Contrôle des espèces ---------------------------------------------------------------------------------------
  readonly counts = signal<CashCount[]>([]);
  readonly accountId = signal<string | null>(null);
  readonly typed = signal('');
  readonly countError = signal<string | null>(null);
  readonly countMessage = signal<string | null>(null);

  protected readonly account = computed(
    () => this.counts().find((c) => c.accountId === this.accountId()) ?? this.counts()[0] ?? null,
  );

  /** Montant compté : entier de MRU, espaces acceptés ; nul tant que la saisie n'en est pas un. */
  protected readonly counted = computed(() => {
    const digits = this.typed().replace(/\s/g, '');
    const value = Number(digits);
    return /^\d+$/.test(digits) && Number.isSafeInteger(value) ? value : null;
  });

  protected readonly gap = computed(() => {
    const counted = this.counted();
    const account = this.account();
    return counted === null || !account ? null : counted - account.balance;
  });

  protected readonly gapText = computed(() => {
    const gap = this.gap();
    return gap === null ? '—' : `${gap > 0 ? '+' : gap < 0 ? '−' : ''}${formatMru(gap)} MRU`;
  });

  protected readonly lastCount = computed(() => {
    const last = this.account()?.last;
    if (!last) {
      return 'Ce compte n’a encore jamais été contrôlé.';
    }
    const gap =
      last.gap === 0
        ? 'sans écart'
        : `écart de ${last.gap > 0 ? '+' : '−'}${formatMru(last.gap)} MRU`;
    return `Dernier contrôle : ${dayOf(last.at)}${last.by ? ` par ${last.by}` : ''}, ${gap}.`;
  });

  // --- 2. Clôture ----------------------------------------------------------------------------------------------------
  readonly closing = signal<ClosingOverview | null>(null);
  readonly checks = signal<ClosingChecks | null>(null);
  readonly closingError = signal<string | null>(null);
  readonly closingMessage = signal<string | null>(null);

  protected readonly monthName = monthName;
  protected readonly ofMonth = ofMonth;
  protected readonly monthOnly = monthOnly;
  protected readonly dayOf = dayOf;
  protected readonly mru = (value: number) => `${formatMru(value)} MRU`;

  /** Vérifications de la planche ; les opérations à valider restent en tête. */
  protected readonly checkList = computed<Check[]>(() => {
    const c = this.checks();
    if (!c) {
      return [];
    }
    const month = ofMonth(c.month);
    return [
      {
        id: 'pending',
        ok: c.pendingCount === 0,
        text:
          c.pendingCount === 0
            ? `Aucune opération ${month} à valider`
            : `${plural(c.pendingCount, 'opération', 'opérations')} ${month} encore à valider`,
      },
      {
        id: 'count',
        ok: c.countedAccounts === c.cashAccounts,
        text:
          c.cashAccounts === 0
            ? 'Aucun compte Espèces à contrôler'
            : c.countedOn
              ? `Contrôle des espèces fait le ${shortDate(c.countedOn)}`
              : 'Contrôle des espèces à faire',
      },
      {
        id: 'receipts',
        ok: c.missingReceipts === 0,
        text:
          c.expenseCount === 0
            ? `Aucune dépense ${month}`
            : c.missingReceipts === 0
              ? `Tous les justificatifs de dépense présents (${c.expenseCount})`
              : `${plural(c.missingReceipts, 'dépense', 'dépenses')} sans justificatif`,
      },
      {
        id: 'dues',
        ok: c.duesWithoutReceipt === 0,
        text:
          c.duesWithoutReceipt === 0
            ? 'Toutes les cotisations encaissées ont un reçu'
            : `${plural(c.duesWithoutReceipt, 'cotisation encaissée', 'cotisations encaissées')} sans reçu`,
      },
    ];
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      const [counts, closing] = await Promise.all([this.service.counts(), this.service.closings()]);
      this.counts.set(counts);
      this.closing.set(closing);
      this.checks.set(
        closing.nextMonth ? await this.service.closingChecks(closing.nextMonth) : null,
      );
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  /** « Réessayer » disparaît en cas de succès : le focus passe au titre, ou revient au bouton. */
  protected async retry(): Promise<void> {
    await this.load();
    afterNextRender(
      () => document.getElementById(this.error() ? 'closing-reload' : 'closing-heading')?.focus(),
      { injector: this.injector },
    );
  }

  protected chooseAccount(event: Event): void {
    this.accountId.set((event.target as HTMLSelectElement).value);
    this.typed.set('');
    this.countError.set(null);
    this.countMessage.set(null);
  }

  protected type(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
    this.countError.set(null);
    this.countMessage.set(null);
  }

  protected async saveCount(event: Event): Promise<void> {
    event.preventDefault();
    const account = this.account();
    const counted = this.counted();
    if (this.busy() || !account) {
      return;
    }
    if (counted === null) {
      this.countError.set('Saisissez le montant compté : un nombre entier de MRU, 0 ou plus');
      document.getElementById('count-amount')?.focus();
      return;
    }
    this.busy.set(true);
    this.countError.set(null);
    const gap = counted - account.balance;
    try {
      await this.service.recordCount({
        accountId: account.accountId,
        countedAmount: counted,
        theoreticalBalance: account.balance,
      });
      this.typed.set('');
      this.countMessage.set(
        gap === 0
          ? 'Contrôle enregistré, sans écart.'
          : 'Contrôle enregistré. L’écart attend la validation d’un autre administrateur.',
      );
      this.service.changed();
    } catch (error) {
      this.countError.set(cashError(error));
    } finally {
      // Après un refus aussi : le solde affiché a pu changer.
      await this.load();
      this.busy.set(false);
    }
  }

  protected askClosing(): void {
    this.closingError.set(null);
    this.closingMessage.set(null);
    this.dialog()?.open();
  }

  protected async close(): Promise<void> {
    const month = this.checks()?.month;
    if (this.busy() || !month) {
      return;
    }
    this.dialog()?.close();
    this.busy.set(true);
    try {
      await this.service.closeMonth(month);
      this.closingMessage.set(`Clôture ${ofMonth(month)} enregistrée.`);
      this.service.changed();
    } catch (error) {
      this.closingError.set(cashError(error));
    } finally {
      await this.load();
      this.busy.set(false);
      afterNextRender(() => document.getElementById('closing-heading')?.focus(), {
        injector: this.injector,
      });
    }
  }

  protected cancelClosing(): void {
    this.dialog()?.close();
    document.getElementById('closing-open')?.focus();
  }
}
