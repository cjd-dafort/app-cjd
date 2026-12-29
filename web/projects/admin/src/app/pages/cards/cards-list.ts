import { ListState } from '../../shared/list/list-state';
import { localListSource } from '../../shared/list/local-list-source';
import { cashError } from '../cash/cash.service';
import { DUE_STATUS_LABELS, matches } from '../dues/dues.models';
import type { CardRow } from './cards-page';
import { CardState } from './cards.models';

const CARD_ORDER: Record<CardState, number> = {
  TO_GENERATE: 0,
  BLOCKED: 1,
  REVOKED: 2,
  ACTIVE: 3,
};

const byName = (a: CardRow, b: CardRow) => a.name.localeCompare(b.name, 'fr');
const due = (row: CardRow) => (row.dueStatus ? DUE_STATUS_LABELS[row.dueStatus] : '');

/** Cartes de membre sur ordinateur (SPEC 021.3) : « Toutes », puis un onglet par état de carte. */
export function cardsList(rows: () => Promise<CardRow[]>): ListState<CardRow> {
  return new ListState<CardRow>(
    localListSource<CardRow>({
      id: (r) => r.memberId,
      rows,
      tabs: {
        ALL: () => true,
        ACTIVE: (r) => r.state === 'ACTIVE',
        TO_GENERATE: (r) => r.state === 'TO_GENERATE',
        BLOCKED: (r) => r.state === 'BLOCKED',
        REVOKED: (r) => r.state === 'REVOKED',
      },
      matches: (r, q) => matches({ name: r.name, phone: null, memberNumber: r.memberNumber }, q),
      filters: {
        category: (r, value) => r.category === value,
        due: (r, value) => r.dueStatus === value,
      },
      sorts: {
        NAME: byName,
        NUMBER: (a, b) =>
          (a.memberNumber ?? '').localeCompare(b.memberNumber ?? '') || byName(a, b),
        CATEGORY: (a, b) => (a.category ?? '').localeCompare(b.category ?? '') || byName(a, b),
        DUE: (a, b) => due(a).localeCompare(due(b), 'fr') || byName(a, b),
        // « À générer » d'abord : ce qui reste à faire (planche PC).
        CARD: (a, b) => CARD_ORDER[a.state] - CARD_ORDER[b.state] || byName(a, b),
      },
      message: cashError,
    }),
    { tab: 'ALL', sort: 'CARD', direction: 'asc' },
  );
}
