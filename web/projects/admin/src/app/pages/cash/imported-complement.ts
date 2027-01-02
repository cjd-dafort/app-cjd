import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { UiIcon } from 'ui';
import { Receipt, TransactionDetail } from './cash.models';
import { CashService, cashError, fieldErrors } from './cash.service';
import { today } from './dates';
import { RECEIPT_TYPES } from './receipt-types';

type Upload =
  | { kind: 'none' }
  | { kind: 'uploading'; name: string; percent: number }
  | { kind: 'ready'; name: string; receipt: Receipt };

/**
 * Compléter une opération reprise des classeurs du club (SPEC 038, US5) : sa vraie date et son justificatif, en deux
 * saisies indépendantes. Chacune est définitive : elle part par son propre bouton, jamais au choix d'un fichier.
 */
@Component({
  selector: 'bo-imported-complement',
  imports: [UiIcon],
  template: `
    @if (part() === 'DATE' && transaction().datePending) {
      <form
        id="confirm-date"
        novalidate
        class="flex flex-col gap-2 rounded-card border border-warning/40 bg-warning-bg p-4"
        (submit)="saveDate($event)"
      >
        <label for="confirm-date-input" class="font-semibold text-ink"
          >Date réelle du versement</label
        >
        <p id="confirm-date-hint" class="text-[13px] leading-normal text-ink">
          La date affichée est provisoire.
          @if (otherParts(); as others) {
            La vraie date vaudra aussi pour {{ others }}, du même versement.
          }
          Vérifiez-la : elle ne se modifie plus ensuite.
        </p>
        <div class="flex flex-wrap gap-2">
          <input
            id="confirm-date-input"
            type="date"
            required
            [max]="max"
            class="min-h-11 min-w-0 grow rounded-field border-[1.5px] border-field bg-white px-3 text-ink"
            [value]="date()"
            [attr.aria-invalid]="dateError() ? 'true' : null"
            [attr.aria-describedby]="
              dateError() ? 'confirm-date-error confirm-date-hint' : 'confirm-date-hint'
            "
            (input)="typeDate($event)"
          />
          <button
            id="confirm-date-save"
            type="submit"
            class="min-h-11 rounded-field bg-navy px-4 font-semibold text-white aria-disabled:opacity-60"
            [attr.aria-disabled]="busy() ? 'true' : null"
          >
            Confirmer la date
          </button>
        </div>
        <div role="alert" class="empty:hidden">
          @if (dateError(); as message) {
            <p id="confirm-date-error" class="text-[13.5px] text-error">{{ message }}</p>
          }
        </div>
      </form>
    }
    @if (part() === 'RECEIPT' && transaction().canAddReceipt) {
      @let state = upload();
      <section
        id="add-receipt"
        aria-labelledby="add-receipt-title"
        class="flex flex-col gap-2 rounded-card border p-4"
        [class]="dragging() ? 'border-navy bg-blue-soft' : 'border-line bg-white'"
        (dragover)="dragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="dropFile($event)"
      >
        <p id="add-receipt-title" class="font-semibold text-ink">Ajouter le justificatif</p>
        <p id="add-receipt-hint" class="text-[13px] leading-normal text-gray">
          Photo ou PDF. Une fois joint, il ne se retire plus.
        </p>
        <input
          #file
          id="add-receipt-file"
          type="file"
          class="hidden"
          aria-labelledby="add-receipt-title"
          [accept]="accept"
          (change)="pick($event)"
        />
        <!-- Présente dès le départ, pour être lue ; sans le pourcentage, qui serait répété. -->
        <p role="status" class="sr-only">
          @if (state.kind === 'uploading') {
            Envoi de {{ state.name }}
          } @else if (state.kind === 'ready') {
            {{ state.name }} est prêt à joindre
          }
        </p>
        @if (state.kind === 'uploading') {
          <p class="break-words" aria-hidden="true">
            Envoi de <bdi>{{ state.name }}</bdi
            >… {{ state.percent }} %
          </p>
          <progress
            class="w-full"
            max="100"
            aria-label="Envoi du justificatif"
            [value]="state.percent"
          ></progress>
        } @else if (state.kind === 'ready') {
          <p id="add-receipt-name" class="flex items-center gap-2 text-ink">
            <ui-icon name="paperclip" [size]="17" class="shrink-0" />
            <bdi class="min-w-0 break-words">{{ state.name }}</bdi>
          </p>
        }
        <div class="flex flex-wrap gap-2">
          @if (state.kind === 'ready') {
            <button
              id="add-receipt-save"
              type="button"
              class="min-h-11 rounded-field bg-navy px-4 font-semibold text-white aria-disabled:opacity-60"
              aria-describedby="add-receipt-name add-receipt-hint"
              [attr.aria-disabled]="busy() ? 'true' : null"
              (click)="attach()"
            >
              Joindre
            </button>
          }
          <button
            id="add-receipt-pick"
            type="button"
            class="min-h-11 rounded-field border border-button-line bg-white px-4 font-medium text-navy aria-disabled:opacity-60"
            [attr.aria-describedby]="
              receiptError() ? 'add-receipt-error add-receipt-hint' : 'add-receipt-hint'
            "
            [attr.aria-disabled]="state.kind === 'uploading' ? 'true' : null"
            (click)="state.kind !== 'uploading' && file.click()"
          >
            {{ state.kind === 'ready' ? 'Changer de fichier' : 'Choisir un fichier' }}
          </button>
        </div>
        <div role="alert" class="empty:hidden">
          @if (receiptError(); as message) {
            <p id="add-receipt-error" class="text-[13.5px] text-error">{{ message }}</p>
          }
        </div>
      </section>
    }
  `,
  host: {
    class: 'flex flex-col gap-3',
    // Un fichier lâché à côté de la zone ne doit pas s'ouvrir à la place du backoffice.
    '(window:dragover)': '$event.preventDefault()',
    '(window:drop)': '$event.preventDefault()',
  },
})
export class ImportedComplement {
  private readonly service = inject(CashService);

  readonly transaction = input.required<TransactionDetail>();
  /** La saisie montrée : la date sous les lignes, le fichier dans la section « Justificatif ». */
  readonly part = input.required<'DATE' | 'RECEIPT'>();
  /** L'opération complétée, et ce qu'il faut annoncer. */
  readonly completed = output<{ transaction: TransactionDetail; message: string }>();
  /** L'opération a changé ailleurs : la fiche se relit et affiche la raison. */
  readonly outdated = output<string>();

  // Une saisie ne suit pas la fiche vers une autre opération.
  private readonly id = computed(() => this.transaction().id);
  protected readonly date = linkedSignal({ source: this.id, computation: () => '' });
  protected readonly dateError = linkedSignal<string, string | null>({
    source: this.id,
    computation: () => null,
  });
  protected readonly upload = linkedSignal<string, Upload>({
    source: this.id,
    computation: () => ({ kind: 'none' }),
  });
  protected readonly receiptError = linkedSignal<string, string | null>({
    source: this.id,
    computation: () => null,
  });
  protected readonly busy = signal(false);
  protected readonly dragging = signal(false);

  protected readonly max = today();
  protected readonly accept = RECEIPT_TYPES.join(',');

  /** « Cotisation 2026-2027 (40 MRU) » : les autres parts d'un versement réparti sur plusieurs exercices. */
  protected readonly otherParts = computed(() =>
    (this.transaction().otherParts ?? [])
      .map((p) => `« ${p.label} » (${p.amount.toLocaleString('fr-FR')} MRU)`)
      .join(' et '),
  );

  hasUnsavedChanges(): boolean {
    const t = this.transaction();
    return (
      (this.part() === 'DATE' && !!t.datePending && this.date() !== '') ||
      (this.part() === 'RECEIPT' && !!t.canAddReceipt && this.upload().kind !== 'none')
    );
  }

  /** Après « Continuer » : on revient à la saisie commencée. */
  focus(): void {
    const field = this.date()
      ? 'confirm-date-input'
      : this.upload().kind === 'ready'
        ? 'add-receipt-save'
        : 'add-receipt-pick';
    document.getElementById(field)?.focus();
  }

  reset(): void {
    this.date.set('');
    this.dateError.set(null);
    this.upload.set({ kind: 'none' });
    this.receiptError.set(null);
  }

  protected typeDate(event: Event): void {
    this.date.set((event.target as HTMLInputElement).value);
    this.dateError.set(null);
  }

  protected async saveDate(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    const date = this.date();
    if (!date || date > this.max) {
      this.refuseDate(date ? 'La date ne peut pas être dans le futur' : 'Indiquez la date');
      return;
    }
    const t = this.transaction();
    await this.send(
      () => this.service.confirmDate(t.id, date, t.version),
      'Date du versement confirmée.',
      (message) => this.refuseDate(message),
    );
  }

  private refuseDate(message: string): void {
    this.dateError.set(message);
    document.getElementById('confirm-date-input')?.focus();
  }

  protected async pick(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = ''; // permet de reprendre le même fichier
    if (file) {
      await this.sendFile(file);
    }
  }

  protected dragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected async dropFile(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file || this.busy() || this.upload().kind === 'uploading') {
      return;
    }
    if (!RECEIPT_TYPES.includes(file.type)) {
      this.receiptError.set('Choisissez une image ou un PDF');
      return;
    }
    await this.sendFile(file);
  }

  private async sendFile(file: File): Promise<void> {
    const id = this.id();
    const show = (state: Upload) => id === this.id() && this.upload.set(state);
    this.receiptError.set(null);
    show({ kind: 'uploading', name: file.name, percent: 0 });
    try {
      const receipt = await this.service.uploadReceipt(file, file.name, (percent) =>
        show({ kind: 'uploading', name: file.name, percent }),
      );
      show({ kind: 'ready', name: file.name, receipt });
      this.follow('add-receipt-save');
    } catch (error) {
      show({ kind: 'none' });
      if (id === this.id()) {
        this.receiptError.set(cashError(error));
        this.follow('add-receipt-pick');
      }
    }
  }

  /** Le focus suit l'envoi, sauf si l'utilisateur saisit déjà autre chose, la date par exemple. */
  private follow(field: string): void {
    setTimeout(() => {
      const active = document.activeElement;
      if (!active || active === document.body || active.closest('#add-receipt')) {
        document.getElementById(field)?.focus();
      }
    });
  }

  protected async attach(): Promise<void> {
    const state = this.upload();
    if (this.busy() || state.kind !== 'ready') {
      return;
    }
    await this.send(
      () => this.service.attachReceipt(this.id(), state.receipt.id),
      'Justificatif joint.',
      (message) => this.receiptError.set(message),
      () => this.upload.set({ kind: 'none' }),
    );
  }

  private async send(
    action: () => Promise<TransactionDetail>,
    message: string,
    refuse: (message: string) => void,
    done: () => void = () => this.date.set(''),
  ): Promise<void> {
    const id = this.id();
    this.busy.set(true);
    try {
      const transaction = await action();
      if (id === this.id()) {
        done();
      }
      this.completed.emit({ transaction, message });
    } catch (error) {
      if (id !== this.id()) {
        return;
      }
      const conflict = error instanceof HttpErrorResponse && error.status === 409;
      // Un mois clôturé se corrige ici, avec une autre date ; les autres conflits viennent d'un changement ailleurs.
      if (conflict && error.error?.code !== 'MONTH_CLOSED') {
        this.outdated.emit(cashError(error));
        return;
      }
      const fields = fieldErrors(error);
      refuse(fields['date'] ?? fields['receiptId'] ?? cashError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
