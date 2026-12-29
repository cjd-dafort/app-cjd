import { ListState } from '../../shared/list/list-state';
import { localListSource } from '../../shared/list/local-list-source';
import { cashError } from '../cash/cash.service';
import { DUE_STATUS_LABELS, DueLine, isBehind, matches } from './dues.models';

const byName = (a: DueLine, b: DueLine) => a.name.localeCompare(b.name, 'fr');

/** Cotisations sur ordinateur (SPEC 014.5) : les montants dus les plus élevés en premier. */
export function duesList(rows: () => Promise<DueLine[]>): ListState<DueLine> {
  return new ListState<DueLine>(
    localListSource<DueLine>({
      id: (l) => l.memberId,
      rows,
      tabs: {
        ALL: () => true,
        BEHIND: (l) => isBehind(l.status),
        UP_TO_DATE: (l) => l.status === 'UP_TO_DATE',
        EXEMPT: (l) => l.status === 'EXEMPT',
      },
      matches,
      filters: {
        category: (l, value) => l.category === value,
        month: (l, value) => l.dueMonths.includes(Number(value)),
      },
      sorts: {
        NAME: byName,
        CATEGORY: (a, b) => (a.category ?? '').localeCompare(b.category ?? '') || byName(a, b),
        // Égalité de montant : ordre alphabétique dans les deux sens du tri.
        DUE: (a, b) => a.remainingDue - b.remainingDue || byName(b, a),
        STATUS: (a, b) =>
          DUE_STATUS_LABELS[a.status].localeCompare(DUE_STATUS_LABELS[b.status], 'fr') ||
          byName(a, b),
      },
      message: cashError,
    }),
    { tab: 'ALL', sort: 'DUE', direction: 'desc' },
  );
}
