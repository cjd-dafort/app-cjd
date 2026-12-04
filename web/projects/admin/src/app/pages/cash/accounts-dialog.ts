import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UiAmount } from 'ui';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { ACCOUNT_TYPES, Account, AccountType, accountTypeLabel } from './cash.models';
import { CashService, cashError, fieldErrors } from './cash.service';

/**
 * Comptes de trésorerie (US1, FR-001, FR-016) : créer, renommer, corriger le solde d'ouverture tant qu'aucune
 * opération n'existe, désactiver ou réactiver, supprimer un compte sans opération. Le numéro Bankily ou Masrvi des
 * paramètres est rappelé en lecture seule.
 */
@Component({
  selector: 'bo-accounts-dialog',
  imports: [BoFormDialog, ReactiveFormsModule, UiAmount],
  templateUrl: './accounts-dialog.html',
})
export class AccountsDialog {
  private readonly service = inject(CashService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly open = input(false);
  readonly closed = output<void>();

  readonly accounts = signal<Account[]>([]);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly busy = signal(false);
  /** Compte en cours de modification (`null` : création). */
  readonly editing = signal<Account | null>(null);
  readonly formOpen = signal(false);
  readonly toDelete = signal<Account | null>(null);
  readonly errors = signal<Record<string, string>>({});

  protected readonly types = ACCOUNT_TYPES;
  protected readonly typeLabel = accountTypeLabel;

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    type: this.fb.control<AccountType>('CASH'),
    openingBalance: this.fb.control<number | null>(0),
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.message.set(null);
          this.cancelForm();
          void this.load();
        });
      }
    });
  }

  protected async load(): Promise<void> {
    try {
      this.accounts.set((await this.service.accounts()).accounts);
      this.error.set(null);
    } catch (error) {
      this.error.set(cashError(error));
    }
  }

  protected startCreate(): void {
    this.editing.set(null);
    this.form.reset({ name: '', type: 'CASH', openingBalance: 0 });
    this.form.controls.type.enable();
    this.form.controls.openingBalance.enable();
    this.errors.set({});
    this.formOpen.set(true);
    this.focus('account-name');
  }

  protected startEdit(account: Account): void {
    this.editing.set(account);
    this.form.reset({
      name: account.name,
      type: account.type,
      openingBalance: account.openingBalance,
    });
    this.form.controls.type.disable();
    if (account.hasTransactions) {
      this.form.controls.openingBalance.disable();
    } else {
      this.form.controls.openingBalance.enable();
    }
    this.errors.set({});
    this.formOpen.set(true);
    this.focus('account-name');
  }

  protected cancelForm(): void {
    const editing = this.editing();
    this.formOpen.set(false);
    this.editing.set(null);
    this.toDelete.set(null);
    this.errors.set({});
    this.focus(editing ? 'account-edit-' + editing.id : 'account-create');
  }

  protected keep(): void {
    const account = this.toDelete();
    this.toDelete.set(null);
    if (account) {
      this.focus('account-delete-' + account.id);
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    const value = this.form.getRawValue();
    const errors: Record<string, string> = {};
    if (!value.name.trim()) {
      errors['name'] = 'Saisissez le nom du compte';
    } else if (value.name.trim().length > 60) {
      errors['name'] = 'Le nom ne doit pas dépasser 60 caractères';
    }
    const opening = value.openingBalance;
    if (opening === null || !Number.isInteger(opening) || opening < 0) {
      errors['openingBalance'] =
        'Le solde d’ouverture doit être un nombre entier de MRU, 0 ou plus';
    }
    this.errors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.focus(errors['name'] ? 'account-name' : 'account-opening');
      return;
    }
    await this.run(async () => {
      const editing = this.editing();
      if (editing) {
        await this.service.updateAccount(editing.id, {
          name: value.name.trim(),
          openingBalance: editing.hasTransactions ? undefined : (opening ?? 0),
          version: editing.version,
        });
        this.message.set(`Compte « ${value.name.trim()} » enregistré.`);
      } else {
        await this.service.createAccount({
          name: value.name.trim(),
          type: value.type,
          openingBalance: opening ?? 0,
        });
        this.message.set(`Compte « ${value.name.trim()} » créé.`);
      }
      this.cancelForm();
      this.focus('account-create');
    });
  }

  protected async toggleActive(account: Account): Promise<void> {
    await this.run(async () => {
      await this.service.updateAccount(account.id, {
        active: !account.active,
        version: account.version,
      });
      this.message.set(
        account.active
          ? `Compte « ${account.name} » désactivé.`
          : `Compte « ${account.name} » réactivé.`,
      );
    });
  }

  protected askDelete(account: Account): void {
    this.toDelete.set(account);
    this.focus('account-delete-cancel');
  }

  protected async confirmDelete(): Promise<void> {
    const account = this.toDelete();
    if (!account || this.busy()) {
      return;
    }
    await this.run(async () => {
      await this.service.deleteAccount(account.id);
      this.message.set(`Compte « ${account.name} » supprimé.`);
      this.toDelete.set(null);
      this.focus('account-create');
    });
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      await this.load();
      this.service.changed();
    } catch (error) {
      const fields = fieldErrors(error);
      if (Object.keys(fields).length > 0) {
        this.errors.set(fields);
      } else {
        this.error.set(cashError(error));
      }
    } finally {
      this.busy.set(false);
    }
  }

  private focus(id: string): void {
    setTimeout(() => document.getElementById(id)?.focus());
  }
}
