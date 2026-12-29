import { Component, afterNextRender, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UiIcon } from 'ui';
import { wideScreen } from '../../shared/wide-screen';
import { cashError, fieldErrors } from '../cash/cash.service';
import {
  CATEGORY_LABELS,
  DueScale,
  DueScaleInput,
  MemberCategory,
  MemberSummary,
  currentFiscalYear,
  parseAmount,
} from './dues.models';
import { DuesService } from './dues.service';
import { ScaleCorrectionDialog } from './scale-correction-dialog';

/**
 * Barème des cotisations (SPEC 022, US3, administrateur ; planches BO-Mobile-Bareme et BO-PC-Bareme) : un montant mensuel
 * par catégorie et le délai de paiement d'un exercice. Un changement ne touche que les mois à venir impayés ; « Corriger
 * une erreur » ouvre la correction des mois déjà dus.
 */
@Component({
  selector: 'bo-scale-page',
  imports: [ReactiveFormsModule, RouterLink, ScaleCorrectionDialog, UiIcon],
  templateUrl: './scale-page.html',
})
export class ScalePage {
  private readonly dues = inject(DuesService);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Exercice ouvert depuis l'écran Cotisations (`?year=2026`). */
  readonly year = input<string | undefined>(undefined);

  protected readonly years = [currentFiscalYear(), currentFiscalYear() - 1];
  protected readonly categories = (Object.keys(CATEGORY_LABELS) as MemberCategory[]).map(
    (value) => ({ value, label: CATEGORY_LABELS[value] }),
  );

  readonly fiscalYear = signal(currentFiscalYear());
  readonly scale = signal<DueScale | null>(null);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly correcting = signal(false);

  /** Dernière demande de montants : les réponses des précédentes sont ignorées (exercice changé entre-temps). */
  private request = 0;

  /**
   * Vrai peu après le premier affichage : un texte ajouté ensuite à la zone d'état est annoncé, un texte arrivé en même
   * temps qu'elle risque de ne pas l'être. Sans délai, les deux arrivent dans la même image.
   */
  private readonly rendered = signal(false);

  /** Montants demandés, pas encore reçus. */
  protected readonly loading = computed(() => this.rendered() && !this.scale() && !this.error());

  /**
   * Champs en lecture seule tant que les montants ne sont pas affichés, puis pendant l'enregistrement : la réponse
   * remplace le contenu des champs et effacerait la saisie (SPEC 029). `readonly` garde le focus, pas `disabled`.
   */
  protected readonly locked = computed(() => !this.scale() || this.busy());

  /** La correction demande un montant déjà fixé. */
  protected readonly correctable = computed(() =>
    Object.values(this.scale()?.amounts ?? {}).some((amount) => amount !== null),
  );

  readonly form = this.fb.group({
    STUDENT: [''],
    ACTIVE_MEMBER: [''],
    BOARD: [''],
    SUPPORTER: [''],
    graceDays: ['30'],
  });

  protected readonly wide = wideScreen();
  /** Registre des membres, lu sur ordinateur seulement : cotisants et attendu (BO-PC-Bareme). */
  private readonly members = signal<MemberSummary[] | null>(null);
  private readonly values = signal(this.form.getRawValue());

  /** Cotisants actifs, non exemptés, par catégorie. */
  private readonly payers = computed(() => {
    const members = this.members();
    if (!members) {
      return null;
    }
    const count: Record<string, number> = {};
    for (const m of members) {
      if (m.status === 'ACTIVE' && m.dueStatus !== 'EXEMPT' && m.category) {
        count[m.category] = (count[m.category] ?? 0) + 1;
      }
    }
    return count;
  });

  protected readonly exempted = computed(
    () =>
      this.members()?.filter((m) => m.status === 'ACTIVE' && m.dueStatus === 'EXEMPT').length ?? 0,
  );

  /** Lignes de l'effet du barème, recalculées pendant la saisie. */
  protected readonly effect = computed(() => {
    const payers = this.payers();
    const values = this.values();
    const lines = this.categories.map(({ value }) => {
      const count = payers ? (payers[value] ?? 0) : null;
      const amount = parseAmount((values[value] ?? '').trim());
      return {
        value,
        count,
        expected: count === null || amount === null ? null : count * amount,
      };
    });
    return {
      byCategory: Object.fromEntries(lines.map((l) => [l.value, l])),
      payers: payers ? lines.reduce((sum, l) => sum + (l.count ?? 0), 0) : null,
      total: payers ? lines.reduce((sum, l) => sum + (l.expected ?? 0), 0) : null,
      /** Une catégorie qui a des cotisants n'a pas de montant : le total est incomplet. */
      partial: lines.some((l) => !!l.count && l.expected === null),
    };
  });

  /** Saisie différente des montants lus : « Enregistrer » et « Annuler » s'activent (BO-PC-Bareme). */
  protected readonly dirty = computed(() => {
    const scale = this.scale();
    const values = this.values();
    return (
      !!scale &&
      (this.categories.some(
        ({ value }) => (values[value] ?? '').trim() !== String(scale.amounts[value] ?? ''),
      ) ||
        (values.graceDays ?? '').trim() !== String(scale.graceDays))
    );
  });

  constructor() {
    afterNextRender(() => setTimeout(() => this.rendered.set(true), 100));
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.values.set(this.form.getRawValue()));
    effect(() => {
      if (this.wide()) {
        void this.loadMembers();
      }
    });
  }

  /** Sans le registre, les cotisants et l'attendu ne sont pas affichés ; le barème reste modifiable. */
  private async loadMembers(): Promise<void> {
    try {
      this.members.set(await this.dues.members());
    } catch {
      this.members.set(null);
    }
  }

  protected format(value: number | null | undefined): string {
    return value === null || value === undefined ? '—' : value.toLocaleString('fr-FR');
  }

  protected reset(): void {
    const scale = this.scale();
    if (scale) {
      this.errors.set({});
      this.error.set(null);
      this.fill(scale);
      this.message.set('Modifications annulées.');
      // Les deux boutons viennent de se griser.
      document.getElementById(`scale-${this.categories[0].value}`)?.focus();
    }
  }

  async ngOnInit(): Promise<void> {
    const asked = Number(this.year());
    if (this.years.includes(asked)) {
      this.fiscalYear.set(asked);
    }
    await this.load();
  }

  protected async changeYear(value: string): Promise<void> {
    this.fiscalYear.set(Number(value));
    this.message.set(null);
    await this.load();
  }

  private async load(): Promise<void> {
    const request = ++this.request;
    this.scale.set(null);
    this.error.set(null);
    this.errors.set({});
    this.form.reset();
    try {
      const scale = await this.dues.scale(this.fiscalYear());
      if (request === this.request) {
        this.fill(scale);
      }
    } catch (error) {
      if (request === this.request) {
        this.error.set(cashError(error));
      }
    }
  }

  private fill(scale: DueScale): void {
    this.scale.set(scale);
    const text = (category: MemberCategory) => String(scale.amounts[category] ?? '');
    this.form.reset({
      STUDENT: text('STUDENT'),
      ACTIVE_MEMBER: text('ACTIVE_MEMBER'),
      BOARD: text('BOARD'),
      SUPPORTER: text('SUPPORTER'),
      graceDays: String(scale.graceDays),
    });
  }

  protected toConfirm(category: MemberCategory): boolean {
    const scale = this.scale();
    return scale !== null && scale.amounts[category] === null;
  }

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  private input(scale: DueScale): DueScaleInput | null {
    const value = this.form.getRawValue();
    const errors: Record<string, string> = {};
    const amounts: DueScaleInput['amounts'] = {};
    for (const { value: category } of this.categories) {
      const raw = value[category].trim();
      const amount = parseAmount(raw);
      if (amount !== null) {
        amounts[category] = amount;
      } else if (raw) {
        errors[`amounts.${category}`] =
          'Le montant doit être un nombre entier de MRU supérieur à 0';
      } else if (scale.amounts[category] !== null) {
        errors[`amounts.${category}`] = 'Un montant déjà fixé ne peut pas être vidé';
      }
    }
    if (Object.keys(errors).length === 0 && Object.keys(amounts).length === 0) {
      errors[`amounts.${this.categories[0].value}`] = 'Fixez le montant d’au moins une catégorie';
    }
    const grace = value.graceDays.trim();
    if (!/^[0-9]{1,2}$/.test(grace) || Number(grace) > 30) {
      errors['graceDays'] = 'Le délai doit être compris entre 0 et 30 jours';
    }
    if (Object.keys(errors).length > 0) {
      this.showErrors(errors);
      return null;
    }
    return { graceDays: Number(grace), amounts, version: scale.version };
  }

  private showErrors(errors: Record<string, string>): void {
    this.errors.set(errors);
    const first = [...this.categories.map((c) => `amounts.${c.value}`), 'graceDays'].find(
      (name) => errors[name],
    );
    if (first) {
      document.getElementById(`scale-${first.replace('amounts.', '')}`)?.focus();
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const scale = this.scale();
    if (!scale || this.busy()) {
      return;
    }
    this.errors.set({});
    this.error.set(null);
    this.message.set(null);
    const input = this.input(scale);
    if (!input) {
      return;
    }
    this.busy.set(true);
    try {
      this.fill(await this.dues.setScale(scale.fiscalYear, input));
      this.message.set('Barème enregistré pour les périodes à venir.');
      // « Enregistrer » se grise : le focus ne doit pas se perdre.
      document.getElementById(`scale-${this.categories[0].value}`)?.focus();
    } catch (error) {
      this.error.set(cashError(error));
      this.showErrors(fieldErrors(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected corrected(scale: DueScale): void {
    this.correcting.set(false);
    this.error.set(null);
    this.errors.set({});
    this.fill(scale);
    this.message.set('Montant corrigé.');
  }
}
