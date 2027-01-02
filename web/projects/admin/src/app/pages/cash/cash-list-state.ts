import { Injectable, inject } from '@angular/core';
import { ListQuery, ListState } from '../../shared/list/list-state';
import {
  DATE_PENDING,
  JournalFilter,
  TransactionPage,
  TransactionSummary,
  TransactionTab,
} from './cash.models';
import { Period, periodRange } from './cash-periods';
import { CashService, cashError } from './cash.service';

/** « Enregistrée » et « Validée » se distinguent par la décision d'un administrateur (BO-PC-Caisse). */
function statusFilter(status: string | undefined): JournalFilter {
  if (status === 'RECORDED' || status === 'APPROVED') {
    return { status: 'VALIDATED', decided: status === 'APPROVED' ? 'true' : 'false' };
  }
  if (status === DATE_PENDING) {
    return { datePending: 'true' };
  }
  return status ? { status: status as JournalFilter['status'] } : {};
}

/** Filtres de l'écran traduits pour l'API ; un critère vide est absent. */
export function journalFilter(query: ListQuery): JournalFilter {
  const { period, account, category, status } = query.filters;
  return {
    ...(period ? periodRange(period as Period, new Date()) : {}),
    ...(account && { accountId: account }),
    ...(category && { categoryId: category }),
    ...statusFilter(status),
    ...(query.q && { q: query.q }),
    ...(query.tab !== 'ALL' && { tab: query.tab as TransactionTab }),
  };
}

export function sortOf(query: ListQuery): string {
  return `${query.sort},${query.direction}`;
}

/**
 * Liste de la caisse sur ordinateur (SPEC 011.2) : la plus récente en premier, sans période par défaut. Fournie par la
 * page Caisse, qui la garde pendant une saisie ou une page entière.
 */
@Injectable()
export class CashListState extends ListState<TransactionSummary, TransactionPage> {
  /** Saisie en cours dans la fiche ouverte, posée par l'écran : sa ligne sortie du filtre ne la referme pas. */
  detailHolds: () => boolean = () => false;

  constructor() {
    const service = inject(CashService);
    super(
      {
        id: (row) => row.id,
        load: (query) =>
          service.journal(journalFilter(query), query.page, query.size, sortOf(query)),
        ids: (query) => service.ids(journalFilter(query), sortOf(query)),
        message: cashError,
        holds: () => this.detailHolds(),
      },
      { tab: 'ALL', sort: 'DATE', direction: 'desc' },
    );
  }

  /** Lien du tableau de bord : l'onglet « À valider », ou le filtre « Rejetée » qui n'a pas d'onglet. */
  showStatus(status: 'PENDING' | 'REJECTED' | typeof DATE_PENDING): void {
    if (status === 'PENDING') {
      this.tab.set('PENDING');
    } else {
      this.filters.set({ status });
    }
  }
}
