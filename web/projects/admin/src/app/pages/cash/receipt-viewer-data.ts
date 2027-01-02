import {
  ReceiptViewerItem,
  ReceiptViewerOperation,
} from '../../shared/bo-receipt-viewer/receipt-viewer.models';
import { Receipt, STATUS_NAMES, TransactionDetail } from './cash.models';
import { CashService } from './cash.service';
import { longDate } from './dates';

/** Éléments de la visionneuse (SPEC 013.2) pour une série de justificatifs de la caisse. */
export function viewerItems(service: CashService, receipts: Receipt[]): ReceiptViewerItem[] {
  return receipts.map((r) => ({
    id: r.id,
    contentType: r.contentType,
    src: service.receiptAddress(r.id),
    downloadSrc: service.receiptAddress(r.id, { download: true }),
  }));
}

/** Série d'une opération : l'actuel d'abord, puis les versions remplacées (FR-002). */
export function seriesOf(detail: TransactionDetail): Receipt[] {
  return detail.receipts?.length ? detail.receipts : detail.receipt ? [detail.receipt] : [];
}

/** Opération liée, affichée à côté du fichier sur ordinateur (FR-006). */
export function viewerOperation(detail: TransactionDetail): ReceiptViewerOperation {
  return {
    label: detail.label,
    account: detail.accountName,
    signedAmount: detail.signedAmount,
    author: detail.createdBy,
    date: longDate(detail.date) + (detail.datePending ? ' (à confirmer)' : ''),
    status: STATUS_NAMES[detail.status] ?? detail.status,
  };
}
