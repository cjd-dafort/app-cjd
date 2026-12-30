import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiBadge, UiIcon, UiProgressBar, UiShareBars, UiStatusPill, formatMru } from 'ui';
import { BoReceiptViewer } from '../../shared/bo-receipt-viewer/bo-receipt-viewer';
import { ReceiptViewerItem } from '../../shared/bo-receipt-viewer/receipt-viewer.models';
import { saveBlob } from '../../shared/save-blob';
import { UndoToast } from '../../shared/undo-toast';
import { CashService, cashError } from '../cash/cash.service';
import { today } from '../cash/dates';
import { GrantAllocateDialog } from './grant-allocate-dialog';
import {
  GRANT_STATUS,
  GrantReport,
  GrantReportLine,
  funderName,
  shortDate,
} from './reports.models';
import { ReportsService } from './reports.service';

type ExportFormat = 'pdf' | 'xlsx';

const EXPORT_NAMES: Record<ExportFormat, string> = { pdf: 'PDF', xlsx: 'Excel' };

/**
 * Fiche d'une subvention (SPEC 015.1, US2 à US4 ; planches `BO-Mobile-Subvention` et `BO-PC-Subvention`) : chiffres,
 * informations, recettes et dépenses rattachées avec leur justificatif numéroté, avertissements de dépassement,
 * « Rattacher » et rapport du bailleur en PDF et en Excel. Une opération non validée est listée mais ne compte pas.
 */
@Component({
  selector: 'bo-grant-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    UiBadge,
    UiIcon,
    UiProgressBar,
    UiShareBars,
    UiStatusPill,
    BoReceiptViewer,
    GrantAllocateDialog,
  ],
  templateUrl: './grant-page.html',
})
export class GrantPage implements OnInit {
  private readonly service = inject(ReportsService);
  private readonly cash = inject(CashService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly toast = inject(UndoToast);

  /** Paramètre de route `:id`. */
  readonly id = input.required<string>();

  readonly report = signal<GrantReport | null>(null);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly exporting = signal<ExportFormat | null>(null);
  /** Dernier rapport téléchargé, annoncé jusqu'à l'action suivante. */
  readonly exported = signal<ExportFormat | null>(null);
  readonly exportError = signal<string | null>(null);
  readonly allocating = signal(false);
  /** Ordinateur : la boîte complète, demandée depuis le panneau. */
  readonly fullDialog = signal(false);
  readonly viewing = signal<ReceiptViewerItem[] | null>(null);
  /** Dès 1024 px, les actions sont dans l'en-tête ; en dessous, les exports sont dans une barre en bas. */
  readonly wide = signal(false);

  protected readonly formatMru = formatMru;
  protected readonly shortDate = shortDate;
  protected readonly funderName = funderName;
  protected readonly status = GRANT_STATUS;
  protected readonly exportNames = EXPORT_NAMES;

  protected readonly incomes = computed(() => this.lines('INCOME'));
  protected readonly expenses = computed(() => this.lines('EXPENSE'));
  protected readonly figures = computed(() => {
    const g = this.report()?.grant;
    return g
      ? [
          { id: 'granted', label: 'Accordé', value: g.grantedAmount },
          { id: 'received', label: 'Reçu', value: g.received },
          { id: 'spent', label: 'Dépensé', value: g.spent },
          { id: 'remaining', label: 'Reste', value: g.remaining },
        ]
      : [];
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(min-width: 64rem)');
      const follow = (e: { matches: boolean }) => this.wide.set(e.matches);
      follow(query);
      query.addEventListener('change', follow);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
    }
  }

  async ngOnInit(): Promise<void> {
    try {
      this.report.set(await this.service.grantReport(this.id()));
    } catch (e) {
      this.error.set(cashError(e));
    }
  }

  private lines(type: GrantReportLine['type']): GrantReportLine[] {
    return this.report()?.transactions.filter((t) => t.type === type) ?? [];
  }

  protected amount(value: number): string {
    return (value < 0 ? '−' : '') + formatMru(value);
  }

  /** « 12/09 » (planche). */
  protected dayMonth(iso: string): string {
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  }

  protected agreementUrl(): string {
    return this.service.agreementUrl(this.id());
  }

  protected openReceipt(line: GrantReportLine): void {
    if (!line.receiptId) {
      return;
    }
    this.viewing.set([
      {
        id: line.receiptId,
        contentType: line.receiptContentType ?? '',
        src: this.cash.receiptAddress(line.receiptId),
        downloadSrc: this.cash.receiptAddress(line.receiptId, { download: true }),
      },
    ]);
  }

  protected openAllocation(): void {
    this.message.set(null);
    this.exported.set(null);
    this.exportError.set(null);
    this.allocating.set(true);
  }

  protected allocated(result: { report: GrantReport; count: number; ids: string[] }): void {
    this.report.set(result.report);
    const n = result.count;
    if (this.wide()) {
      this.toast.show(
        n === 1 ? '1 dépense rattachée' : `${n} dépenses rattachées`,
        () => void this.detach(result.ids),
      );
    } else {
      this.message.set(n === 1 ? '1 opération rattachée.' : `${n} opérations rattachées.`);
    }
    this.closeAllocation();
  }

  /** « Annuler » (SPEC 015.1) : les dépenses quittent la subvention, leur action liée reste. */
  private async detach(ids: string[]): Promise<void> {
    let failure: string | null = null;
    try {
      for (const id of ids) {
        const current = await this.service.allocation(id);
        // Déplacée entre-temps : son rattachement n'est pas défait.
        if (current.grantId !== this.id()) {
          failure =
            'Une dépense n’est plus rattachée à cette subvention : elle reste telle quelle.';
          continue;
        }
        await this.service.allocate(id, null, current.actionId, current.version);
      }
    } catch (e) {
      failure = cashError(e);
    }
    // Relue même après un échec : une partie des dépenses a pu être détachée.
    try {
      this.report.set(await this.service.grantReport(this.id()));
    } catch (e) {
      failure = cashError(e);
    }
    if (failure) {
      this.toast.fail(failure);
    } else {
      this.toast.show('Rattachement annulé');
    }
    this.document.getElementById('grant-allocate')?.focus();
  }

  /** Le focus revient au bouton « Rattacher », quelle que soit la façon de fermer. */
  protected closeAllocation(): void {
    if (!this.allocating()) {
      return;
    }
    this.allocating.set(false);
    this.fullDialog.set(false);
    afterNextRender(() => this.document.getElementById('grant-allocate')?.focus(), {
      injector: this.injector,
    });
  }

  protected async export(format: ExportFormat): Promise<void> {
    if (this.exporting()) {
      return;
    }
    this.exporting.set(format);
    this.exportError.set(null);
    this.exported.set(null);
    this.message.set(null);
    try {
      const file = await this.service.grantReportFile(this.id(), format);
      saveBlob(file, `rapport-subvention-${today()}.${format}`, this.document);
      this.exported.set(format);
    } catch (e) {
      this.exportError.set(
        `Le rapport ${EXPORT_NAMES[format]} n’a pas été téléchargé. ${cashError(e)}`,
      );
    } finally {
      this.exporting.set(null);
    }
  }
}
