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
  /** Versements repris, comptés à une date provisoire (SPEC 038, FR-022). */
  pendingDates?: { count: number; amount: number };
}

/** « 3 versements (400 MRU)… » ; nul sans date à confirmer. */
export function pendingDatesNote(report: Pick<AnnualReport, 'pendingDates'> | null): string | null {
  const pending = report?.pendingDates;
  if (!pending?.count) {
    return null;
  }
  const many = pending.count > 1;
  return (
    `${pending.count} versement${many ? 's' : ''} (${pending.amount.toLocaleString('fr-FR')} MRU) à date à confirmer : ` +
    `compté${many ? 's' : ''} dans ce bilan à une date provisoire.`
  );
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

/** Nom actuel du partenaire lié, sinon le bailleur enregistré (SPEC 015.1, FR-003). */
export function funderName(grant: Pick<Grant, 'funder' | 'partnerName'>): string {
  return grant.partnerName ?? grant.funder;
}

/** « Exercice 2025-2026 (clôturé) ». */
export function yearOptionLabel(option: YearOption): string {
  return `Exercice ${option.label} (${option.closed ? 'clôturé' : 'en cours'})`;
}

/** Premier jour de l'exercice (1er septembre de l'année de début). */
export function firstDay(year: number): string {
  return `${year}-09-01`;
}

export type GrantStatus = 'GRANTED' | 'ONGOING' | 'CLOSED';

/** Filtre de la liste : `ONGOING` (défaut de l'API) réunit « Accordée » et « En cours » (SPEC 015.1, FR-004). */
export type GrantFilter = 'ONGOING' | 'CLOSED' | 'ALL';

export const GRANT_STATUS: Record<
  GrantStatus,
  { label: string; tone: 'success' | 'info' | 'neutral' }
> = {
  GRANTED: { label: 'Accordée', tone: 'success' },
  ONGOING: { label: 'En cours', tone: 'info' },
  CLOSED: { label: 'Clôturée', tone: 'neutral' },
};

export interface GrantInput {
  /** Ignoré par l'API quand `partnerId` désigne un partenaire visible : son nom s'impose. */
  funder: string;
  title: string;
  titleAr: string | null;
  grantedAmount: number;
  startDate: string;
  endDate: string;
  agreementReference: string | null;
  actionId: string | null;
  partnerId: string | null;
  status: GrantStatus;
  version?: number;
}

export interface Grant extends GrantInput {
  id: string;
  /** Nom du partenaire lié, même masqué ; `null` sans partenaire. */
  partnerName: string | null;
  hasAgreement: boolean;
  received: number;
  spent: number;
  spentShare: number;
  remaining: number;
  toReceive: number;
  /** Dépensé au-delà du montant accordé. */
  overrun: number;
  /** Dépensé au-delà du montant reçu. */
  receivedOverrun: number;
  allocationCount: number;
  version: number;
}

export interface Option {
  id: string;
  label: string;
  /** Logo d'un partenaire, pour l'aperçu de la fiche (SPEC 015.5). */
  logoUrl?: string | null;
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
  receiptId: string | null;
  /** « J-01 », dans l'ordre des dates des dépenses (calculé par l'API, identique dans le PDF et l'Excel). */
  receiptNumber: string | null;
  receiptContentType: string | null;
}

export interface GrantReport {
  grant: Grant;
  transactions: GrantReportLine[];
  byCategory: AmountLine[];
}

/** Opération de la caisse que l'on peut rattacher à la subvention (SPEC 015.1, US3). */
export interface AllocatableTransaction {
  id: string;
  date: string;
  type: 'INCOME' | 'EXPENSE';
  label: string;
  category: string | null;
  amount: number;
  status: 'PENDING' | 'VALIDATED';
  outsidePeriod: boolean;
}

/** `total` : nombre trouvé ; `items` : les 100 plus récentes au plus. */
export interface AllocatablePage {
  total: number;
  items: AllocatableTransaction[];
}

export interface AllocatableFilter {
  q: string;
  type: 'INCOME' | 'EXPENSE' | null;
  allDates: boolean;
}

/** Nombre d'opérations rattachables en une fois (FR-008). */
export const MAX_ALLOCATIONS = 100;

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
  /** Le 31 août de l'exercice est passé : il peut être publié (SPEC 015.2). */
  closed: boolean;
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
  /** Empreinte de `computed`, renvoyée à la publication : refusée si les chiffres ont changé. */
  figuresToken: string;
  /** Un ou deux dons : comptés avec « Autre », nombre non publié. */
  donationsGrouped: boolean;
  unassignedCategories: string[];
  missing: string[];
  /** Versements repris, comptés à une date provisoire (SPEC 038, FR-022). */
  pendingDates?: { count: number; amount: number };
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
