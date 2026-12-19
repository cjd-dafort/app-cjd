import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BoFormDialog } from '../../shared/bo-form-dialog';
import { cashError, fieldErrors } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  DueScale,
  DueScaleCorrectionPreview,
  MemberCategory,
  formatMru,
  parseAmount,
} from './dues.models';
import { DuesService } from './dues.service';

/**
 * « Corriger une erreur » (SPEC 022, US3-6, US3-7) : catégorie, bon montant et motif, puis l'effet exact avant de
 * confirmer. La confirmation porte la version lue par l'aperçu : un barème modifié entre-temps est refusé.
 */
@Component({
  selector: 'bo-scale-correction-dialog',
  imports: [BoFormDialog, ReactiveFormsModule],
  templateUrl: './scale-correction-dialog.html',
})
export class ScaleCorrectionDialog {
  private readonly dues = inject(DuesService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly open = input(false);
  readonly scale = input.required<DueScale>();
  readonly closed = output<void>();
  readonly corrected = output<DueScale>();

  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly preview = signal<DueScaleCorrectionPreview | null>(null);

  protected readonly formatMru = formatMru;
  protected readonly categories = computed(() =>
    (Object.keys(CATEGORY_LABELS) as MemberCategory[])
      .filter((value) => this.scale().amounts[value] !== null)
      .map((value) => ({
        value,
        label: `${CATEGORY_LABELS[value]} (${formatMru(this.scale().amounts[value] ?? 0)})`,
      })),
  );

  readonly form = this.fb.group({
    category: this.fb.control<MemberCategory | ''>(''),
    amount: [''],
    reason: [''],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => this.reset());
      }
    });
    // Un aperçu ne vaut que pour la catégorie et le montant affichés.
    this.form.controls.category.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.preview.set(null));
    this.form.controls.amount.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.preview.set(null));
  }

  private reset(): void {
    this.error.set(null);
    this.errors.set({});
    this.preview.set(null);
    this.form.reset();
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  private values(): { category: MemberCategory; amount: number; reason: string } | null {
    const { category, amount: raw, reason: text } = this.form.getRawValue();
    const amount = parseAmount(raw);
    const reason = text.trim();
    const errors: Record<string, string> = {};
    if (!category) {
      errors['category'] = 'Choisissez une catégorie';
    }
    if (amount === null) {
      errors['amount'] = 'Le montant doit être un nombre entier de MRU supérieur à 0';
    }
    if (!reason) {
      errors['reason'] = 'Indiquez le motif de la correction';
    }
    if (!category || amount === null || !reason) {
      this.showErrors(errors);
      return null;
    }
    return { category, amount, reason };
  }

  private showErrors(errors: Record<string, string>): void {
    this.errors.set(errors);
    const first = ['category', 'amount', 'reason'].find((name) => errors[name]);
    if (first) {
      document.getElementById(`correction-${first}`)?.focus();
    }
  }

  /** Premier envoi : l'aperçu ; second envoi, l'effet sous les yeux : la correction. */
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    this.error.set(null);
    this.errors.set({});
    const values = this.values();
    if (!values) {
      return;
    }
    const year = this.scale().fiscalYear;
    const preview = this.preview();
    this.busy.set(true);
    try {
      if (preview) {
        this.corrected.emit(
          await this.dues.correctScale(year, { ...values, version: preview.version }),
        );
      } else {
        this.preview.set(await this.dues.previewCorrection(year, values.category, values.amount));
      }
    } catch (error) {
      this.preview.set(null);
      this.error.set(cashError(error));
      this.showErrors(fieldErrors(error));
    } finally {
      this.busy.set(false);
    }
  }
}
