import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiAmount, UiIcon, formatMru } from 'ui';
import { SessionService } from '../../auth/session.service';
import { BoConfirmDialog } from '../../shared/bo-confirm-dialog';
import { UndoToast } from '../../shared/undo-toast';
import { CashCount, ClosingChecks, ClosingOverview } from './cash.models';
import { CashService, cashError } from './cash.service';
import { dayMonth, dayOf, monthName, monthOnly, ofMonth, shortDate } from './dates';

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
  private readonly toast = inject(UndoToast);
  private readonly session = inject(SessionService);

  /** Sur ordinateur (BO-PC-Cloture) : bouton en tête et confirmation dans la carte ; au téléphone, un dialogue. */
  protected readonly wide = signal(false);
  protected readonly confirming = signal(false);
  /** Mois que l'on vient de clôturer : la carte le montre « Clôturé » au lieu de passer au suivant. */
  protected readonly closed = signal<ClosingChecks | null>(null);
  protected readonly shown = computed(() => this.closed() ?? this.checks());
  protected readonly userName = computed(() => this.session.user()?.name ?? '');

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  // --- 1. Contrôle des espèces ---------------------------------------------------------------------------------------
  readonly counts = signal<CashCount[]>([]);
  readonly accountId = signal<string | null>(null);
  readonly typed = signal('');
  readonly countError = signal<string | null>(null);

  protected readonly account = computed(
    () => this.counts().find((c) => c.accountId === this.accountId()) ?? this.counts()[0] ?? null,
  );

  /** Montant compté : entier de MRU, espaces acceptés ; nul tant que la saisie n'en est pas un. */
  protected readonly counted = computed(() => {
    const digits = this.typed().replace(/\s/g, '');
    const value = Number(digits);
    return /^\d+$/.test(digits) && Number.isSafeInteger(value) ? value : null;
  });

  /** « 18 000 » à la sortie du champ (BO-PC-Cloture). */
  protected groupCounted(): void {
    const value = this.counted();
    if (this.wide() && value !== null) {
      this.typed.set(formatMru(value));
    }
  }

  protected readonly gap = computed(() => {
    const counted = this.counted();
    const account = this.account();
    return counted === null || !account ? null : counted - account.balance;
  });

  /** « MRU » est lu avec le champ quand il est écrit à côté. */
  protected readonly countDescription = computed(() => {
    const ids = [this.countError() ? 'count-error' : null, this.wide() ? 'count-unit' : null];
    return ids.filter(Boolean).join(' ') || null;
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
    return `Dernier contrôle : ${shortDate(last.at.slice(0, 10))}${last.by ? ` par ${last.by}` : ''}, ${gap}.`;
  });

  // --- 2. Clôture ----------------------------------------------------------------------------------------------------
  readonly closing = signal<ClosingOverview | null>(null);
  readonly checks = signal<ClosingChecks | null>(null);
  readonly closingError = signal<string | null>(null);

  protected readonly monthName = monthName;
  protected readonly ofMonth = ofMonth;
  protected readonly monthOnly = monthOnly;
  protected readonly dayOf = dayOf;
  protected readonly mru = (value: number) => `${formatMru(value)} MRU`;

  /** Vérifications de la planche ; les opérations à valider restent en tête. */
  protected readonly checkList = computed<Check[]>(() => {
    const c = this.shown();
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
              ? `Contrôle des espèces fait le ${dayMonth(c.countedOn)}`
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
            : `${plural(c.duesWithoutReceipt, 'cotisation encaissée', 'cotisations encaissées')} sans reçu envoyé`,
      },
      ...(c.datesPending
        ? [
            {
              id: 'dates',
              ok: false,
              text: `${plural(c.datesPending, 'versement', 'versements')} repris à date à confirmer`,
            },
          ]
        : []),
    ];
  });

  /** Une vraie date ne pourrait plus entrer dans un mois clôturé : l'API refuse (SPEC 038, FR-026). */
  protected readonly datesMissing = computed(() => !this.closed() && !!this.checks()?.datesPending);

  /** « d’octobre » : le mois qui suit, pour les annulations après clôture. */
  protected readonly ofNextMonth = (month: string) => {
    const [year, number] = month.split('-').map(Number);
    const next = number === 12 ? [year + 1, 1] : [year, number + 1];
    return ofMonth(`${next[0]}-${String(next[1]).padStart(2, '0')}`);
  };
  protected readonly capitalMonth = (month: string) => {
    const name = monthOnly(month);
    return name.charAt(0).toUpperCase() + name.slice(1);
  };

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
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
  }

  protected type(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
    this.countError.set(null);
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
      this.toast.show(
        gap === 0 ? 'Contrôle enregistré, caisse juste' : 'Contrôle enregistré, écart à valider',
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
    if (this.wide()) {
      this.confirming.set(true);
      setTimeout(() => document.getElementById('closing-cancel')?.focus());
      return;
    }
    this.dialog()?.open();
  }

  protected async close(): Promise<void> {
    const checks = this.checks();
    if (this.busy() || !checks) {
      return;
    }
    this.dialog()?.close();
    this.busy.set(true);
    try {
      await this.service.closeMonth(checks.month);
      this.closed.set(checks);
      this.toast.show(`${this.capitalName(checks.month)} est clôturé`);
      this.service.changed();
    } catch (error) {
      this.closingError.set(cashError(error));
    } finally {
      this.confirming.set(false);
      await this.load();
      this.busy.set(false);
      afterNextRender(() => document.getElementById('closing-heading')?.focus(), {
        injector: this.injector,
      });
    }
  }

  /** « Septembre 2026 ». */
  private capitalName(month: string): string {
    const name = monthName(month);
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  protected cancelClosing(): void {
    this.dialog()?.close();
    this.confirming.set(false);
    setTimeout(() => document.getElementById('closing-open')?.focus());
  }
}
