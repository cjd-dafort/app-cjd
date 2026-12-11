import {
  Component,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { problemOf } from '../../shared/api-errors';
import { Account } from '../cash/cash.models';
import { CashService, cashError, fieldErrors } from '../cash/cash.service';
import { Overpayment, formatMru, todayIso } from './dues.models';
import { DuesService } from './dues.service';

/** Membre à encaisser : nom, exercice, montant proposé (reste dû à ce jour, sinon une mensualité ; null si inconnu). */
export interface PaymentTarget {
  memberId: string;
  name: string;
  fiscalYear: number;
  label: string;
  remaining: number | null;
}

/**
 * Encaisser une cotisation (US3, SC-001) : montant, date, compte de trésorerie. Un paiement supérieur au reste dû
 * demande de choisir : lier l'excédent à l'exercice suivant, ou l'enregistrer tel quel (US3-3).
 */
@Component({
  selector: 'bo-payment-dialog',
  imports: [BoFormDialog, ReactiveFormsModule],
  templateUrl: './payment-dialog.html',
})
export class PaymentDialog {
  private readonly dues = inject(DuesService);
  private readonly cash = inject(CashService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);

  readonly open = input(false);
  readonly target = input<PaymentTarget | null>(null);
  /** Sans `target` (bouton « Encaisser » de l'en-tête) : membres proposés dans une liste. */
  readonly choices = input<PaymentTarget[]>([]);
  readonly chosen = signal<PaymentTarget | null>(null);
  readonly closed = output<void>();
  readonly paid = output<void>();

  readonly accounts = signal<Account[]>([]);
  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  /** Reste dû renvoyé par l'API quand le paiement le dépasse : l'écran demande le choix. */
  readonly overpaid = signal<number | null>(null);

  protected readonly formatMru = formatMru;

  readonly form = this.fb.group({
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    paidOn: [todayIso(), Validators.required],
    accountId: ['', Validators.required],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => {
          const target = this.target();
          this.chosen.set(target);
          this.error.set(null);
          this.errors.set({});
          this.overpaid.set(null);
          this.form.reset({
            amount: target?.remaining && target.remaining > 0 ? target.remaining : null,
            paidOn: todayIso(),
            accountId: '',
          });
          void this.loadAccounts();
        });
      }
    });
  }

  private async loadAccounts(): Promise<void> {
    try {
      const active = (await this.cash.accounts()).accounts.filter((a) => a.active);
      this.accounts.set(active);
      if (active.length === 1) {
        this.form.controls.accountId.setValue(active[0].id);
      }
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected choose(memberId: string): void {
    const target = this.choices().find((c) => c.memberId === memberId) ?? null;
    this.chosen.set(target);
    this.errors.update((e) => ({ ...e, memberId: '' }));
    this.form.controls.amount.setValue(
      target?.remaining && target.remaining > 0 ? target.remaining : null,
    );
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  protected async save(event: Event, overpayment?: Overpayment): Promise<void> {
    event.preventDefault();
    const target = this.chosen();
    if (!target) {
      this.errors.set({ memberId: 'Choisissez le membre' });
      document.getElementById('payment-memberId')?.focus();
      return;
    }
    if (this.busy()) {
      return;
    }
    const value = this.form.getRawValue();
    const local: Record<string, string> = {};
    if (!value.amount || value.amount < 1 || !Number.isInteger(value.amount)) {
      local['amount'] = 'Le montant doit être un nombre entier de MRU supérieur à 0';
    }
    if (!value.paidOn) {
      local['paidOn'] = 'Indiquez la date du paiement';
    }
    if (!value.accountId) {
      local['accountId'] = 'Choisissez le compte de trésorerie';
    }
    if (Object.keys(local).length > 0) {
      this.errors.set(local);
      document.getElementById(`payment-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    this.busy.set(true);
    try {
      await this.dues.pay(target.memberId, target.fiscalYear, {
        amount: value.amount!,
        paidOn: value.paidOn,
        accountId: value.accountId,
        overpayment,
      });
      this.paid.emit();
    } catch (error) {
      const problem = problemOf(error);
      if (problem?.['code'] === 'OVERPAYMENT') {
        this.overpaid.set(Number(problem['remaining'] ?? 0));
        // Le choix apparaît sous le formulaire : le focus y va pour qu'il soit annoncé et atteint au clavier.
        afterNextRender(() => document.getElementById('payment-carry-forward')?.focus(), {
          injector: this.injector,
        });
      } else {
        this.errors.set(fieldErrors(error));
        this.error.set(cashError(error));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
