import { formatMru } from 'ui';
import { ListState } from '../../shared/list/list-state';
import { LocalList, localListSource } from '../../shared/list/local-list-source';
import { cashError } from '../cash/cash.service';
import { AnnualReport, GRANT_STATUS, Grant, funderName } from './reports.models';

/** Listes de l'écran Rapports sur ordinateur (SPEC 015.3, BO-PC-Rapports-Categories). */
export type ReportListView = 'categories' | 'grants' | 'accounts';

/** Ligne commune : `id` est aussi la clé envoyée à l'export. */
export interface ReportRow {
  id: string;
  name: string;
}

export interface CategoryRow extends ReportRow {
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  /** Part dans son type : recettes et dépenses sont calculées séparément (FR-001). */
  percent: number;
}

export interface GrantRow extends ReportRow {
  project: string;
  received: number;
  spent: number;
  spentShare: number;
  remaining: number;
  /** Dépensé au-delà de l'accordé. */
  overrun: number;
  /** Dépensé au-delà du reçu : c'est lui qui rend le reste négatif (SPEC 015.1, US3-3). */
  receivedOverrun: number;
  status: GrantDisplayStatus;
}

export interface AccountRow extends ReportRow {
  active: boolean;
  opening: number;
  inflow: number;
  outflow: number;
  closing: number;
}

export type GrantDisplayStatus = 'ONGOING' | 'SETTLED' | 'GRANTED' | 'CLOSED';

export const GRANT_DISPLAY_STATUS: Record<
  GrantDisplayStatus,
  { label: string; tone: 'success' | 'info' | 'neutral' }
> = {
  ONGOING: GRANT_STATUS.ONGOING,
  SETTLED: { label: 'Soldée', tone: 'success' },
  GRANTED: GRANT_STATUS.GRANTED,
  CLOSED: GRANT_STATUS.CLOSED,
};

export const CATEGORY_TYPE = { INCOME: 'Recette', EXPENSE: 'Dépense' } as const;

/** « − 1 500 » : `formatMru` ne porte pas le signe. */
export function signedMru(amount: number): string {
  return `${amount < 0 ? '− ' : ''}${formatMru(amount)}`;
}

/** Une part non nulle arrondie à 0 s'affiche « < 1 % ». */
export function shareLabel(row: Pick<CategoryRow, 'amount' | 'percent'>): string {
  return row.percent === 0 && row.amount > 0 ? '< 1 %' : `${row.percent} %`;
}

export function categoryRows(report: AnnualReport): CategoryRow[] {
  const rows = (type: CategoryRow['type'], lines: AnnualReport['incomeByCategory']) =>
    lines.map((l) => ({
      id: `${type}:${l.label}`,
      name: l.label,
      type,
      amount: l.amount,
      percent: l.percent,
    }));
  return [...rows('INCOME', report.incomeByCategory), ...rows('EXPENSE', report.expenseByCategory)];
}

/** « Soldée » (research R-04) : subvention en cours qui a dépensé tout ce qu'elle a reçu. */
export function grantRows(grants: readonly Grant[]): GrantRow[] {
  return grants.map((g) => ({
    id: g.id,
    name: funderName(g),
    project: g.title,
    received: g.received,
    spent: g.spent,
    spentShare: g.spentShare,
    remaining: g.remaining,
    overrun: g.overrun,
    receivedOverrun: g.receivedOverrun,
    status: g.status === 'ONGOING' && g.received > 0 && g.remaining === 0 ? 'SETTLED' : g.status,
  }));
}

export function accountRows(report: AnnualReport): AccountRow[] {
  return report.accounts.map((a) => ({ id: a.name, ...a }));
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
const contains = (text: string, query: string) => fold(text).includes(fold(query));
const byName = (a: ReportRow, b: ReportRow) => a.name.localeCompare(b.name, 'fr');

/** Tri d'une colonne de nombres ; à égalité, ordre alphabétique. */
function byNumber<Row extends ReportRow>(value: (row: Row) => number) {
  return (a: Row, b: Row) => value(a) - value(b) || byName(a, b);
}

function list<Row extends ReportRow>(
  source: Pick<LocalList<Row>, 'rows' | 'tabs' | 'matches' | 'filters' | 'sorts'>,
  sort: string,
): ListState<Row> {
  return new ListState<Row>(
    localListSource<Row>({ ...source, id: (row) => row.id, message: cashError }),
    { tab: 'ALL', sort, direction: 'desc' },
  );
}

export function categoryList(rows: () => CategoryRow[]): ListState<CategoryRow> {
  return list<CategoryRow>(
    {
      rows,
      tabs: {
        ALL: () => true,
        INCOME: (r) => r.type === 'INCOME',
        EXPENSE: (r) => r.type === 'EXPENSE',
      },
      matches: (r, q) => contains(r.name, q),
      filters: {},
      sorts: {
        NAME: byName,
        TYPE: (a, b) =>
          CATEGORY_TYPE[a.type].localeCompare(CATEGORY_TYPE[b.type], 'fr') || byName(a, b),
        AMOUNT: byNumber((r) => r.amount),
        PERCENT: byNumber((r) => r.percent),
      },
    },
    'AMOUNT',
  );
}

/**
 * Les subventions clôturées ne sont montrées qu'à la demande (SPEC 015.1, FR-004) : `closed` dit si le filtre
 * « Statut » les demande.
 */
export function grantList(
  rows: () => Promise<GrantRow[]>,
  closed: () => boolean,
): ListState<GrantRow> {
  return list<GrantRow>(
    {
      rows: async () => (await rows()).filter((r) => closed() || r.status !== 'CLOSED'),
      tabs: { ALL: () => true },
      matches: (r, q) => contains(`${r.name} ${r.project}`, q),
      filters: { status: (r, value) => r.status === value },
      sorts: {
        NAME: byName,
        PROJECT: (a, b) => a.project.localeCompare(b.project, 'fr') || byName(a, b),
        RECEIVED: byNumber((r) => r.received),
        SPENT: byNumber((r) => r.spent),
      },
    },
    'RECEIVED',
  );
}

export function accountList(rows: () => AccountRow[]): ListState<AccountRow> {
  return list<AccountRow>(
    {
      rows,
      tabs: { ALL: () => true },
      matches: (r, q) => contains(r.name, q),
      filters: {},
      sorts: {
        NAME: byName,
        OPENING: byNumber((r) => r.opening),
        INFLOW: byNumber((r) => r.inflow),
        OUTFLOW: byNumber((r) => r.outflow),
        CLOSING: byNumber((r) => r.closing),
      },
    },
    'CLOSING',
  );
}
