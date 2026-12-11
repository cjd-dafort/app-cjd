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
