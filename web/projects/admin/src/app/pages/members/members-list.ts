import { ListState } from '../../shared/list/list-state';
import { localListSource } from '../../shared/list/local-list-source';
import { cashError } from '../cash/cash.service';
import { DUE_STATUS_LABELS, MemberSummary, matches } from '../dues/dues.models';

const byName = (a: MemberSummary, b: MemberSummary) => a.name.localeCompare(b.name, 'fr');

/** Liste du registre sur ordinateur (SPEC 011.2) : « Actifs », « Anciens », « Tous », triée par nom. */
export function membersList(rows: () => Promise<MemberSummary[]>): ListState<MemberSummary> {
  return new ListState<MemberSummary>(
    localListSource<MemberSummary>({
      id: (m) => m.id,
      rows,
      tabs: {
        ACTIVE: (m) => m.status === 'ACTIVE',
        FORMER: (m) => m.status === 'FORMER',
        ALL: () => true,
      },
      matches,
      filters: {
        category: (m, value) => m.category === value,
        due: (m, value) => m.dueStatus === value,
      },
      sorts: {
        NAME: byName,
        NUMBER: (a, b) =>
          (a.memberNumber ?? '').localeCompare(b.memberNumber ?? '') || byName(a, b),
        CATEGORY: (a, b) => (a.category ?? '').localeCompare(b.category ?? '') || byName(a, b),
        DUE: (a, b) =>
          (a.dueStatus ? DUE_STATUS_LABELS[a.dueStatus] : '').localeCompare(
            b.dueStatus ? DUE_STATUS_LABELS[b.dueStatus] : '',
            'fr',
          ) || byName(a, b),
      },
      message: cashError,
    }),
    { tab: 'ACTIVE', sort: 'NAME', direction: 'asc' },
  );
}
