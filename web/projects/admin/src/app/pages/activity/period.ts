import { dayKey } from 'ui';

/** Périodes proposées par le journal (SPEC 011.1, FR-016). */
export type Period = 'DAYS_7' | 'DAYS_30' | 'MONTHS_3' | 'MONTHS_12' | 'ALL' | 'CUSTOM';

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'DAYS_7', label: '7 derniers jours' },
  { value: 'DAYS_30', label: '30 derniers jours' },
  { value: 'MONTHS_3', label: '3 derniers mois' },
  { value: 'MONTHS_12', label: '12 derniers mois' },
  { value: 'ALL', label: 'Tout le journal' },
  { value: 'CUSTOM', label: 'Période personnalisée' },
];

export interface DayRange {
  from: string;
  to: string;
}

/**
 * Jours de début et de fin (compris, à Nouakchott) d'une période, aujourd'hui inclus : « 7 derniers jours » commence
 * six jours plus tôt, « 3 derniers mois » le même jour trois mois plus tôt, ou le dernier jour de ce mois s'il est plus
 * court (31 mai → 28 février). Vides pour « Tout le journal ».
 */
export function periodRange(period: Exclude<Period, 'CUSTOM'>, now: Date = new Date()): DayRange {
  const to = dayKey(now);
  switch (period) {
    case 'DAYS_7':
      return { from: daysBefore(to, 6), to };
    case 'DAYS_30':
      return { from: daysBefore(to, 29), to };
    case 'MONTHS_3':
      return { from: monthsBefore(to, 3), to };
    case 'MONTHS_12':
      return { from: monthsBefore(to, 12), to };
    case 'ALL':
      return { from: '', to: '' };
  }
}

// Calcul en UTC sur le jour civil : ni fuseau du navigateur, ni heure d'été.
function daysBefore(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - count);
  return date.toISOString().slice(0, 10);
}

function monthsBefore(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1 - count, 1));
  const last = new Date(Date.UTC(year, month - count, 0)).getUTCDate();
  first.setUTCDate(Math.min(date, last));
  return first.toISOString().slice(0, 10);
}
