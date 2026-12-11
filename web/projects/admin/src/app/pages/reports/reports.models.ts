/** Rapports financiers (SPEC 015) : types de l'API `/api/admin/reports`, `/grants`, `/allocations`, `/transparency`. */

export interface YearOption {
  year: number;
  label: string;
  closed: boolean;
}

export interface AmountLine {
  label: string;
  amount: number;
  percent: number;
}

export interface MonthAmounts {
  month: string;
  income: number;
  expense: number;
}

export interface AccountYear {
  name: string;
  opening: number;
  inflow: number;
  outflow: number;
  closing: number;
  active: boolean;
}

export interface AnnualReport {
  year: number;
  label: string;
  closed: boolean;
  income: number;
  expense: number;
  result: number;
  available: number;
  availableOn: string;
  incomeByCategory: AmountLine[];
  expenseByCategory: AmountLine[];
  monthly: MonthAmounts[];
  accounts: AccountYear[];
  /** Entrées et sorties hors transferts entre comptes. */
  totals: { opening: number; inflow: number; outflow: number; closing: number };
  pendingExpenses: number;
  transactionCount: number;
}

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const SHORT_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function utc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** « 31 août 2026 », « 1er septembre 2025 ». */
export function longDate(iso: string): string {
  return LONG_DATE.format(utc(iso)).replace(/^1 /, '1er ');
}

/** « 31 août 2026 », « 1er sept. 2025 ». */
export function shortDate(iso: string): string {
  return SHORT_DATE.format(utc(iso)).replace(/^1 /, '1er ');
}

/** « Exercice 2025-2026 (clôturé) ». */
export function yearOptionLabel(option: YearOption): string {
  return `Exercice ${option.label} (${option.closed ? 'clôturé' : 'en cours'})`;
}

/** Premier jour de l'exercice (1er septembre de l'année de début). */
export function firstDay(year: number): string {
  return `${year}-09-01`;
}

export type GrantStatus = 'ONGOING' | 'CLOSED';

export interface GrantInput {
  funder: string;
  title: string;
  grantedAmount: number;
  startDate: string;
  endDate: string;
  agreementReference: string | null;
  actionId: string | null;
  partnerId: string | null;
  version?: number;
}

export interface Grant extends GrantInput {
  id: string;
  status: GrantStatus;
  hasAgreement: boolean;
  received: number;
  spent: number;
  spentShare: number;
  remaining: number;
  toReceive: number;
  overrun: number;
  allocationCount: number;
  version: number;
}

export interface Option {
  id: string;
  label: string;
}

export interface AllocationOptions {
  grants: Option[];
  actions: Option[];
  partners: Option[];
}

export interface AllocationChange {
  changedAt: string;
  changedBy: string;
  grantBefore: string | null;
  grantAfter: string | null;
  actionBefore: string | null;
  actionAfter: string | null;
}

export interface Allocation {
  transactionId: string;
  grantId: string | null;
  actionId: string | null;
  version: number | null;
  history: AllocationChange[];
}

/** « Reçu 150 000 · dépensé 138 200 (92 %) · reste 11 800 MRU ». */
export function grantSummary(g: Grant, format: (n: number) => string, unit = ' MRU'): string {
  const remaining = (g.remaining < 0 ? '−' : '') + format(g.remaining);
  return `Reçu ${format(g.received)} · dépensé ${format(g.spent)} (${g.spentShare} %) · reste ${remaining}${unit}`;
}

export interface GrantReportLine {
  id: string;
  date: string;
  type: 'INCOME' | 'EXPENSE';
  label: string;
  category: string | null;
  amount: number;
  status: 'PENDING' | 'VALIDATED' | 'REJECTED' | 'CANCELLED';
  counted: boolean;
  receiptReference: string | null;
}

export interface GrantReport {
  grant: Grant;
  transactions: GrantReportLine[];
  byCategory: AmountLine[];
}

export const LINE_STATUS: Record<GrantReportLine['status'], string> = {
  PENDING: 'À valider',
  VALIDATED: 'Validée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
};

/** « du 1er septembre 2025 au 31 août 2026 ». */
export function grantPeriod(g: Pick<Grant, 'startDate' | 'endDate'>): string {
  return `du ${longDate(g.startDate)} au ${longDate(g.endDate)}`;
}

export type DueStatusKey = 'UP_TO_DATE' | 'PARTIAL' | 'LATE' | 'EXEMPT' | 'UNKNOWN_AMOUNT';

export interface DuesSummary {
  year: number;
  label: string;
  amountKnown: boolean;
  counts: Record<DueStatusKey, number>;
  labels: Record<DueStatusKey, string>;
  collected: number;
  expectedToDate: number;
  expected: number;
  memberCount: number;
}

export const DUE_STATUS_ORDER: DueStatusKey[] = [
  'UP_TO_DATE',
  'PARTIAL',
  'LATE',
  'EXEMPT',
  'UNKNOWN_AMOUNT',
];

export function lastDay(year: number): string {
  return `${year + 1}-08-31`;
}

const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** « 2025-09 » → « septembre 2025 ». */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return MONTH.format(new Date(Date.UTC(y, m - 1, 1)));
}

export interface TransparencyStatus {
  year: number;
  status: 'DRAFT' | 'PUBLISHED' | 'PUBLISHED_MODIFIED';
  publishedAt: string | null;
  languages: ('fr' | 'ar')[];
  figuresChanged: boolean;
  onSite: boolean;
}

export interface TransparencyTexts {
  intro: string;
  directShare: string;
  remaining: string;
  remainingNone: string;
}

export interface ExpenseGroup {
  labelFr: string;
  labelAr: string;
  categoryIds: string[];
}

export interface TransparencyDraft {
  version: number;
  expenseGroups: ExpenseGroup[];
  directCategoryIds: string[];
  hiddenFunders: string[];
  texts: { fr: TransparencyTexts; ar: TransparencyTexts };
}

export interface SnapshotPart {
  labelFr: string;
  labelAr: string;
  amount: number;
  percent: number;
}

export interface TransparencySnapshot {
  fiscalYear: number;
  label: string;
  publishedOn: string | null;
  income: { total: number; parts: SnapshotPart[] };
  expenses: { total: number; parts: SnapshotPart[] };
  directShare: number;
  remaining: number;
  funders: { name: string; logoUrl: string | null }[];
  donationCount: number;
  fr: TransparencyTexts;
  ar: TransparencyTexts;
  languages: ('fr' | 'ar')[];
}

export interface TransparencyEditor {
  status: TransparencyStatus;
  draft: TransparencyDraft;
  computed: TransparencySnapshot;
  unassignedCategories: string[];
  missing: string[];
  nameWarning: boolean;
  categories: { id: string; nameFr: string; active: boolean }[];
  candidateFunders: string[];
}

/** « Bilan publié le 15 septembre 2026 en français et en arabe ». */
export function publishedLabel(s: TransparencyStatus): string {
  if (!s.publishedAt) {
    return 'Synthèse non publiée sur le site.';
  }
  const date = longDate(s.publishedAt.slice(0, 10));
  const languages = s.languages.includes('ar')
    ? 'en français et en arabe'
    : 'en français seulement';
  return `Bilan publié le ${date} ${languages}.`;
}
