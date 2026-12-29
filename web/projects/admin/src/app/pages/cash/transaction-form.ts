import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { UiAmount, UiChoice, UiChoiceChips, UiIcon, UiSwitch, UiToast, formatMru } from 'ui';
import {
  Account,
  CashWarning,
  Category,
  Receipt,
  TYPE_LABELS,
  TransactionInput,
  TransactionType,
} from './cash.models';
import { CashService, cashError, fieldErrors, warningsOf } from './cash.service';
import { today } from './dates';
import { viewerItems } from './receipt-viewer-data';
import { HasUnsavedChanges, warnBeforeUnload } from '../../shared/unsaved-changes';
import { BoReceiptViewer } from '../../shared/bo-receipt-viewer/bo-receipt-viewer';

/** État du justificatif : rien, envoi en cours, envoyé, ou échec (la saisie est conservée). */
type ReceiptState =
  | { kind: 'none' }
  | { kind: 'uploading'; name: string; percent: number }
  | { kind: 'done'; receipt: Receipt; name: string; preview: string | null }
  | { kind: 'failed'; name: string; message: string };

const TITLES: Record<TransactionType, string> = {
  INCOME: 'Nouvelle recette',
  EXPENSE: 'Nouvelle dépense',
  TRANSFER: 'Nouveau transfert',
};

const BUTTONS: Record<TransactionType, string> = {
  INCOME: 'Enregistrer la recette',
  EXPENSE: 'Enregistrer la dépense',
  TRANSFER: 'Enregistrer le transfert',
};

/** Entier de MRU saisi, 0 sinon. */
function whole(text: string): number {
  return /^\d+$/.test(digits(text)) ? Number(digits(text)) : 0;
}

/** Saisie sans les espaces de groupement des milliers (« 8 500 »). */
function digits(text: string): string {
  return text.replace(/\s/g, '');
}

/** Formats acceptés par l'API pour un justificatif (FR-004, `PrivateDocumentStore`) ; l'API reste l'autorité. */
export const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function acceptedReceipt(file: File): boolean {
  return RECEIPT_TYPES.includes(file.type);
}

/**
 * Saisie d'une opération (US2, US3, US5) : type, montant, date, compte, catégorie, libellé, payeur ou bénéficiaire,
 * justificatif (photo ou PDF, obligatoire pour une dépense). Au téléphone, une colonne (BO-Mobile-Operation) ; sur
 * ordinateur, page entière en deux colonnes avec actions dans l'en-tête, dépôt du justificatif par glisser-déposer
 * et « Effet sur le compte » (BO-PC-Operation, FR-017). Le justificatif part dès qu'il est choisi ; un échec réseau
 * garde la saisie et propose « Réessayer ». La route `:id/edit` reprend une dépense en attente ou refusée de son
 * auteur.
 */
@Component({
  selector: 'bo-transaction-form',
  imports: [
    BoReceiptViewer,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    UiAmount,
    UiChoiceChips,
    UiIcon,
    UiSwitch,
    UiToast,
  ],
  templateUrl: './transaction-form.html',
  host: {
    // Un fichier lâché à côté de la zone de dépôt ne doit pas remplacer la page (saisie perdue).
    '(window:dragover)': '$event.preventDefault()',
    '(window:drop)': '$event.preventDefault()',
  },
})
export class TransactionForm implements HasUnsavedChanges {
  private readonly service = inject(CashService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Opération à modifier (paramètre de route `:id`, route `:id/edit`). */
  readonly id = input<string | undefined>(undefined);
  /** Type proposé à l'ouverture (`?type=INCOME|EXPENSE|TRANSFER`). */
  readonly initialType = input<string | undefined>(undefined, { alias: 'type' });

  readonly accounts = signal<Account[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly warnings = signal<CashWarning[] | null>(null);
  readonly receipt = signal<ReceiptState>({ kind: 'none' });
  /** Visionneuse du justificatif joint ouverte (SPEC 013.2) : la saisie en cours est conservée. */
  readonly viewing = signal(false);
  protected readonly receiptItems = computed(() => {
    const state = this.receipt();
    return state.kind === 'done' ? viewerItems(this.service, [state.receipt]) : [];
  });
  /** Au-delà de 1024 px : actions dans l'en-tête et zone de dépôt (le balisage diffère). */
  readonly wide = signal(false);
  /** Un fichier est glissé au-dessus de la zone de dépôt. */
  readonly dragging = signal(false);

  /** Opération reprise (modification d'une dépense non validée). */
  readonly editId = signal<string | null>(null);
  private version: number | undefined;
  /** Dépense « Enregistrée » reprise : son montant est déjà retiré du compte. */
  private readonly counted = signal<{ accountId: string; amount: number } | null>(null);
  /** Dernier fichier choisi : « Réessayer » le renvoie sans le redemander. */
  private lastFile: File | null = null;
  /** La recette vient d'être enregistrée : la quitter ne perd rien. */
  private recorded = false;

  readonly type = signal<TransactionType>('EXPENSE');
  readonly accountId = signal<string | null>(null);
  readonly targetAccountId = signal<string | null>(null);
  readonly categoryId = signal<string | null>(null);
  /** Choix du donateur d'un don (SPEC 013.4) : désactivés au départ, ils s'excluent. */
  readonly anonymous = signal(false);
  readonly namePublic = signal(false);
  protected readonly donation = computed(
    () =>
      this.type() === 'INCOME' &&
      !!this.categories().find((c) => c.id === this.categoryId())?.donation,
  );
  readonly threshold = signal(5000);
  /** « Enregistrée, saisissez la suivante » (BO-PC-Operation). */
  readonly notice = signal('');
  private noticeTimer?: ReturnType<typeof setTimeout>;

  readonly form = this.fb.group({
    amount: [''],
    date: [today()],
    label: [''],
    payee: [''],
    fee: [''],
  });

  protected readonly maxDate = today();
  protected readonly receiptAccept = RECEIPT_TYPES.join(',');
  protected readonly typeChoices: UiChoice[] = (['INCOME', 'EXPENSE', 'TRANSFER'] as const).map(
    (t) => ({ value: t, label: TYPE_LABELS[t] }),
  );

  protected readonly title = computed(() =>
    this.editId() ? 'Modifier la dépense' : TITLES[this.type()],
  );
  protected readonly button = computed(() => BUTTONS[this.type()]);

  protected readonly accountChoices = computed<UiChoice[]>(() =>
    this.accounts()
      .filter((a) => a.active)
      .map((a) => ({
        value: a.id,
        // Noms seuls (planches) : le solde est dans « Effet sur le compte ».
        label: a.name,
      })),
  );

  /** Barre segmentée de la planche, tant que les noms y tiennent. */
  protected readonly accountVariant = computed(() =>
    this.wide() && this.accountChoices().length <= 5 ? 'segmented-navy' : 'chips',
  );

  private readonly values = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  private readonly amountValue = computed(() => {
    this.values();
    return whole(this.form.controls.amount.value);
  });
  private readonly feeValue = computed(() => {
    this.values();
    return this.type() === 'TRANSFER' ? whole(this.form.controls.fee.value) : 0;
  });

  /**
   * « Effet sur le compte » (BO-PC-Operation, BO-PC-Transfert) : solde du compte choisi, mouvement (frais compris) et
   * solde après, puis celui du compte d'arrivée d'un transfert.
   */
  protected readonly accountEffect = computed(() => {
    const account = this.accounts().find((a) => a.id === this.accountId());
    const amount = this.amountValue();
    if (!account || amount <= 0) {
      return null;
    }
    const type = this.type();
    const moved = amount + this.feeValue();
    const counted = this.counted();
    const balance = account.balance + (counted?.accountId === account.id ? counted.amount : 0);
    const target = this.accounts().find((a) => a.id === this.targetAccountId());
    return {
      name: account.name,
      before: account.balance,
      label: type === 'INCOME' ? 'Recette' : type === 'TRANSFER' ? 'Transfert et frais' : 'Dépense',
      moved: type === 'INCOME' ? moved : -moved,
      after: balance + (type === 'INCOME' ? moved : -moved),
      target:
        type === 'TRANSFER' && target && target.id !== account.id
          ? { name: target.name, after: target.balance + amount }
          : null,
    };
  });

  protected readonly insufficient = computed(
    () => this.type() !== 'INCOME' && (this.accountEffect()?.after ?? 0) < 0,
  );
  protected readonly sameAccounts = computed(
    () =>
      this.type() === 'TRANSFER' &&
      this.accountId() === this.targetAccountId() &&
      !!this.accountId(),
  );
  protected readonly needsValidation = computed(
    () => this.type() === 'EXPENSE' && this.amountValue() > this.threshold(),
  );
  protected readonly missingReceipt = computed(
    () => this.type() === 'EXPENSE' && this.receipt().kind !== 'done',
  );

  /** Raison du blocage affichée près des actions, dans l'ordre de la planche (SPEC 013.7, 013.5). */
  protected readonly blocker = computed(() => {
    this.values();
    if (this.amountValue() <= 0) return 'Indiquez un montant';
    if (this.insufficient()) return 'Solde insuffisant';
    if (this.sameAccounts()) return 'Deux comptes identiques';
    if (this.missingReceipt()) return 'Justificatif manquant';
    if (!this.form.controls.label.value.trim()) return 'Indiquez un libellé';
    if (this.missingDonorName()) return 'Indiquez le nom du donateur';
    return null;
  });

  private missingDonorName(): boolean {
    return this.donation() && this.namePublic() && !this.form.controls.payee.value.trim();
  }

  protected chooseAnonymous(on: boolean): void {
    this.errors.update(({ payee: _, ...rest }) => rest);
    this.anonymous.set(on);
    if (on) {
      this.namePublic.set(false);
    }
  }

  protected chooseNamePublic(on: boolean): void {
    this.errors.update(({ payee: _, ...rest }) => rest);
    this.namePublic.set(on);
    if (on) {
      this.anonymous.set(false);
    }
  }

  private resetDonor(): void {
    this.anonymous.set(false);
    this.namePublic.set(false);
  }

  /** Erreur du montant, puis, sur ordinateur, l'effet sur le compte (lu avec le champ plutôt qu'à chaque frappe). */
  protected readonly amountDescription = computed(() => {
    const ids = [
      this.errors()['amount'] ? 'transaction-amount-error' : null,
      this.wide() ? 'account-effect-text' : null,
      this.needsValidation() ? 'effect-validation' : null,
    ].filter((id) => id !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  });

  protected readonly categoryChoices = computed<UiChoice[]>(() => {
    const direction = this.type() === 'INCOME' ? 'INCOME' : 'EXPENSE';
    return this.categories()
      .filter((c) => c.selectable && c.direction === direction)
      .map((c) => ({ value: c.id, label: c.nameFr }));
  });

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => this.revokePreview());
    destroy.onDestroy(() => clearTimeout(this.noticeTimer));
    warnBeforeUnload(() => this.hasUnsavedChanges());
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      destroy.onDestroy(() => query.removeEventListener('change', follow));
    }
    // Type demandé par la barre d'actions (« Recette », « Dépense », « Transfert ») ; suivi si on rappuie dessus.
    effect(() => {
      const type = this.initialType();
      untracked(() => {
        if (!this.id() && (type === 'INCOME' || type === 'EXPENSE' || type === 'TRANSFER')) {
          this.chooseType(type);
        }
      });
    });
    // Comptes, catégories et, en modification, l'opération : lus une fois à l'ouverture.
    let started = false;
    effect(() => {
      const id = this.id() ?? null;
      if (!started) {
        started = true;
        untracked(() => void this.load(id));
      }
    });
  }

  /** Recette commencée (SPEC 011.3, US1) ; la dépense et le transfert ne changent pas ici (013.4, FR-010). */
  hasUnsavedChanges(): boolean {
    const v = this.form.getRawValue();
    return (
      this.type() === 'INCOME' &&
      !this.recorded &&
      (!!(v.amount.trim() || v.label.trim() || v.payee.trim()) || this.receipt().kind !== 'none')
    );
  }

  private async load(id: string | null): Promise<void> {
    try {
      const [overview, categories] = await Promise.all([
        this.service.accounts(),
        this.service.categories(),
      ]);
      this.accounts.set(overview.accounts);
      this.threshold.set(overview.validationThreshold);
      this.categories.set(categories);
      if (id) {
        const t = await this.service.read(id);
        if (!t.canEdit) {
          this.error.set('Cette opération ne peut plus être modifiée.');
          return;
        }
        this.editId.set(id);
        this.counted.set(
          t.status === 'VALIDATED' ? { accountId: t.accountId, amount: t.amount } : null,
        );
        this.version = t.version;
        this.type.set(t.type);
        this.accountId.set(t.accountId);
        this.categoryId.set(t.categoryId);
        this.form.setValue({
          amount: formatMru(t.amount),
          date: t.date,
          label: t.label,
          payee: t.payee ?? '',
          fee: '',
        });
        if (t.receipt) {
          this.receipt.set({
            kind: 'done',
            receipt: t.receipt,
            name: 'Justificatif joint',
            preview: null,
          });
        }
      } else {
        const active = overview.accounts.filter((a) => a.active);
        if (active.length === 1) {
          this.accountId.set(active[0].id);
        }
      }
    } catch (error) {
      this.error.set(cashError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected chooseType(value: string | null): void {
    if (value === 'INCOME' || value === 'EXPENSE' || value === 'TRANSFER') {
      this.type.set(value);
      this.categoryId.set(null);
      this.resetDonor();
      this.warnings.set(null);
      this.errors.set({});
    }
  }

  /** Liste native plutôt que des puces : la liste des catégories peut être longue (BO-Mobile-Operation). */
  protected chooseCategory(event: Event): void {
    this.categoryId.set((event.target as HTMLSelectElement).value || null);
    this.resetDonor();
  }

  protected chooseSource(value: string | null): void {
    this.accountId.set(value);
  }

  // --- Justificatif ---------------------------------------------------------------------------------

  protected pickFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permet de reprendre la même photo
    if (file) {
      this.lastFile = file;
      void this.upload(file);
    }
  }

  /** Glisser-déposer (ordinateur, constitution II) : même envoi que le choix de fichier. */
  protected dragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  /** Le contour suit le survol de la zone, pas celui de ses enfants (texte, bouton). */
  protected dragLeave(event: DragEvent): void {
    const zone = event.currentTarget as HTMLElement;
    if (!zone.contains(event.relatedTarget as Node | null)) {
      this.dragging.set(false);
    }
  }

  protected dropFile(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) {
      return;
    }
    if (!acceptedReceipt(file)) {
      this.errors.update((e) => ({
        ...e,
        receiptId: 'Choisissez une image ou un PDF',
      }));
      // Le bouton porte le message (aria-describedby) : le refus est lu, pas seulement vu.
      setTimeout(() => document.getElementById('receipt-add')?.focus());
      return;
    }
    this.lastFile = file;
    void this.upload(file);
  }

  protected retry(): void {
    if (this.lastFile) {
      void this.upload(this.lastFile);
    }
  }

  protected removeReceipt(): void {
    this.revokePreview();
    this.receipt.set({ kind: 'none' });
    this.lastFile = null;
    setTimeout(() => document.getElementById('receipt-add')?.focus());
  }

  private async upload(file: File): Promise<void> {
    this.revokePreview();
    this.receipt.set({ kind: 'uploading', name: file.name, percent: 0 });
    try {
      const receipt = await this.service.uploadReceipt(file, file.name, (percent) =>
        this.receipt.set({ kind: 'uploading', name: file.name, percent }),
      );
      const preview =
        file.type.startsWith('image/') && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : null;
      this.receipt.set({ kind: 'done', receipt, name: file.name, preview });
      this.errors.update(({ receiptId: _, ...rest }) => rest);
    } catch (error) {
      this.receipt.set({ kind: 'failed', name: file.name, message: cashError(error) });
    }
  }

  private revokePreview(): void {
    const state = this.receipt();
    if (state.kind === 'done' && state.preview && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(state.preview);
    }
  }

  protected receiptSize(size: number): string {
    return size >= 1024 * 1024
      ? `${(size / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
      : `${Math.max(1, Math.round(size / 1024))} ko`;
  }

  /** « 8 500 » à la sortie du champ, dans les deux formats. */
  protected groupAmount(): void {
    const amount = this.form.controls.amount;
    const value = whole(amount.value);
    if (value > 0) {
      amount.setValue(formatMru(value));
    }
  }

  // --- Enregistrement -------------------------------------------------------------------------------

  protected fieldError(name: string): string | null {
    return this.errors()[name] ?? null;
  }

  /** Contrôles avant envoi ; l'API refait les mêmes et reste l'autorité. */
  private check(): Record<string, string> {
    const v = this.form.getRawValue();
    const errors: Record<string, string> = {};
    const type = this.type();
    if (whole(v.amount) <= 0) {
      errors['amount'] = 'Le montant doit être un nombre entier de MRU supérieur à 0';
    }
    if (!v.date) {
      errors['date'] = 'Indiquez la date';
    } else if (v.date > today()) {
      errors['date'] = 'La date ne peut pas être dans le futur';
    }
    if (!errors['amount'] && this.insufficient()) {
      errors['amount'] = 'Solde insuffisant';
    }
    if (type === 'TRANSFER' && v.fee.trim() && !/^\d+$/.test(v.fee.trim())) {
      errors['fee'] = 'Les frais doivent être un nombre entier de MRU';
    }
    if (!this.accountId()) {
      errors['accountId'] =
        type === 'TRANSFER' ? 'Choisissez le compte de départ' : 'Choisissez le compte';
    }
    if (type === 'TRANSFER') {
      if (!this.targetAccountId()) {
        errors['targetAccountId'] = 'Choisissez le compte de destination';
      } else if (this.sameAccounts()) {
        errors['targetAccountId'] = 'Choisissez deux comptes différents';
      }
    } else if (!this.categoryId()) {
      errors['categoryId'] = 'Choisissez une catégorie';
    }
    if (!v.label.trim()) {
      errors['label'] = 'Saisissez un libellé';
    }
    if (this.missingDonorName()) {
      errors['payee'] = 'Indiquez le nom du donateur';
    }
    if (type === 'EXPENSE') {
      if (!v.payee.trim()) {
        errors['payee'] = 'Indiquez à qui la dépense a été payée';
      }
      if (this.receipt().kind !== 'done') {
        errors['receiptId'] = 'Joignez un justificatif';
      }
    }
    // Quel que soit le type : partir sans attendre perdrait le justificatif choisi.
    if (this.receipt().kind === 'uploading') {
      errors['receiptId'] = 'Attendez la fin de l’envoi du justificatif';
    }
    return errors;
  }

  private static readonly ORDER = [
    'amount',
    'date',
    'accountId',
    'targetAccountId',
    'fee',
    'categoryId',
    'label',
    'payee',
    'receiptId',
  ];

  private focusFirstError(errors: Record<string, string>): void {
    // Sur ordinateur, « Payé à » précède « Libellé ».
    const order = this.wide()
      ? TransactionForm.ORDER.flatMap((f) =>
          f === 'label' ? ['payee', 'label'] : f === 'payee' ? [] : [f],
        )
      : TransactionForm.ORDER;
    const first = order.find((f) => errors[f]);
    const ids: Record<string, string> = {
      amount: 'transaction-amount',
      date: 'transaction-date',
      accountId: 'transaction-account-label',
      targetAccountId: 'transaction-target-label',
      fee: 'transaction-fee',
      categoryId: 'transaction-category',
      label: 'transaction-label',
      payee: 'transaction-payee',
      receiptId: 'receipt-add',
    };
    if (first) {
      setTimeout(() => {
        const element = document.getElementById(ids[first]);
        // Groupe de puces : le focus va sur sa puce active.
        const radio = element?.parentElement?.querySelector<HTMLElement>(
          '[role=radio][tabindex="0"]',
        );
        (radio ?? element)?.focus();
      });
    }
  }

  protected wantAnother = false;

  protected async submit(event?: Event, confirmed = false, another = false): Promise<void> {
    event?.preventDefault();
    // « Enregistrer quand même » reprend le choix fait avant l'avertissement.
    if (!confirmed) {
      this.wantAnother = another;
    }
    // Envoi du justificatif en cours : `check()` le signale sous le champ.
    if (this.busy()) {
      return;
    }
    const errors = this.check();
    this.errors.set(errors);
    if (Object.keys(errors).length > 0) {
      this.warnings.set(null);
      this.focusFirstError(errors);
      return;
    }
    const v = this.form.getRawValue();
    const type = this.type();
    const state = this.receipt();
    const input: TransactionInput = {
      type,
      date: v.date,
      amount: whole(v.amount),
      accountId: this.accountId()!,
      targetAccountId: type === 'TRANSFER' ? this.targetAccountId() : null,
      categoryId: type === 'TRANSFER' ? null : this.categoryId(),
      label: v.label.trim(),
      payee: this.donation() && this.anonymous() ? null : v.payee.trim() || null,
      donorAnonymous: this.donation() && this.anonymous(),
      donorNamePublic: this.donation() && this.namePublic(),
      receiptId: state.kind === 'done' ? state.receipt.id : null,
      confirmedWarnings: confirmed ? (this.warnings() ?? []).map((w) => w.code) : [],
      version: this.version,
      fee: type === 'TRANSFER' && v.fee.trim() ? Number(v.fee.trim()) : null,
    };
    this.notice.set('');
    this.busy.set(true);
    this.error.set(null);
    try {
      const id = this.editId();
      const saved = id ? await this.service.edit(id, input) : await this.service.create(input);
      this.warnings.set(null);
      this.service.changed();
      if (another) {
        await this.next();
        return;
      }
      this.recorded = true;
      await this.router.navigate(['/cash', saved.id], {
        state: { saved: saved.status === 'PENDING' ? 'PENDING' : 'RECORDED' },
      });
    } catch (error) {
      const warnings = warningsOf(error);
      if (warnings) {
        this.warnings.set(warnings);
        setTimeout(() => document.getElementById('warnings-confirm')?.focus());
        return;
      }
      const fields = fieldErrors(error);
      if (Object.keys(fields).length > 0) {
        this.errors.set(fields);
        this.focusFirstError(fields);
      } else {
        this.error.set(cashError(error));
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** « Enregistrer et saisir une autre » : le type et la date restent, les soldes sont relus. */
  private async next(): Promise<void> {
    this.form.reset({ date: this.form.controls.date.value });
    this.categoryId.set(null);
    this.resetDonor();
    this.targetAccountId.set(null);
    this.removeReceipt();
    this.accounts.set((await this.service.accounts()).accounts);
    this.notice.set('Enregistrée, saisissez la suivante');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => this.notice.set(''), 3200);
    setTimeout(() => document.getElementById('transaction-amount')?.focus());
  }

  protected cancelWarnings(): void {
    this.warnings.set(null);
    setTimeout(() => document.getElementById('transaction-submit')?.focus());
  }
}
