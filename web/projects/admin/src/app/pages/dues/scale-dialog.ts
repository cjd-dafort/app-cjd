import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { cashError, fieldErrors } from '../cash/cash.service';
import { AMOUNT_PLACEHOLDER } from './dues.models';
import { DuesService } from './dues.service';

/** Barème d'un exercice (US2, administrateur) : montant en MRU et date limite de paiement. */
@Component({
  selector: 'bo-scale-dialog',
  imports: [BoFormDialog, ReactiveFormsModule],
  templateUrl: './scale-dialog.html',
})
export class ScaleDialog {
  private readonly dues = inject(DuesService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly open = input(false);
  readonly fiscalYear = input.required<number>();
  readonly label = input.required<string>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly known = signal(false);
  private version: number | undefined;

  protected readonly placeholder = AMOUNT_PLACEHOLDER;

  readonly form = this.fb.group({
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    deadline: [''],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => void this.load());
      }
    });
  }

  private async load(): Promise<void> {
    this.error.set(null);
    this.errors.set({});
    const year = this.fiscalYear();
    try {
      const scale = await this.dues.scale(year);
      this.version = scale.version;
      this.known.set(true);
      this.form.reset({ amount: scale.amount, deadline: scale.deadline });
    } catch (error) {
      this.version = undefined;
      this.known.set(false);
      // Date limite proposée : 30 jours après le 1er septembre (hypothèse de la spec, modifiable).
      this.form.reset({ amount: null, deadline: `${year}-10-01` });
      if (!(error instanceof HttpErrorResponse && error.status === 404)) {
        this.error.set(cashError(error));
      }
    }
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const value = this.form.getRawValue();
    if (!value.amount || value.amount < 1 || !Number.isInteger(value.amount)) {
      this.errors.set({ amount: 'Le montant doit être un nombre entier de MRU supérieur à 0' });
      document.getElementById('scale-amount')?.focus();
      return;
    }
    this.busy.set(true);
    try {
      await this.dues.setScale(this.fiscalYear(), {
        amount: value.amount,
        deadline: value.deadline,
        version: this.version,
      });
      this.saved.emit();
    } catch (error) {
      this.errors.set(fieldErrors(error));
      this.error.set(cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
