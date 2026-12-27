/** Période du journal : mois en cours, mois précédent, exercice en cours ou tout. */
export type Period = 'MONTH' | 'PREVIOUS_MONTH' | 'FISCAL_YEAR' | 'ALL';

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function iso(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Bornes de la période, calculées à la date du jour (l'exercice commence le 1er septembre). */
export function periodRange(
  period: Period,
  today: Date,
): { from: string | null; to: string | null } {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (period) {
    case 'MONTH':
      return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
    case 'PREVIOUS_MONTH':
      return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case 'FISCAL_YEAR': {
      const start = m >= 8 ? y : y - 1;
      return { from: iso(new Date(start, 8, 1)), to: iso(new Date(start + 1, 7, 31)) };
    }
    default:
      return { from: null, to: null };
  }
}

/** « Octobre 2026 » */
export function monthName(date: Date): string {
  const name = MONTHS[date.getMonth()];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${date.getFullYear()}`;
}
