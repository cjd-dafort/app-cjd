const SHORT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const LONG = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/** Date ISO « 2026-10-07 » lue comme une date du calendrier, sans décalage de fuseau. */
function calendar(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** « 7 oct. » */
export function shortDate(isoDate: string): string {
  return SHORT.format(calendar(isoDate));
}

/** « 7 octobre 2026 » */
export function longDate(isoDate: string): string {
  return LONG.format(calendar(isoDate));
}

/** « 7 octobre à 09:12 » (heure de Nouakchott). */
export function moment(instant: string): string {
  return TIME.format(new Date(instant));
}

/** Date du jour au format ISO, dans le fuseau de l'appareil. */
export function today(): string {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}
