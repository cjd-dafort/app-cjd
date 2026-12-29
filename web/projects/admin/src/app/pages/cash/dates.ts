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

const DAY = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Africa/Nouakchott',
});
const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long' });

/** « 7 octobre 2026 » pour un instant (jour de Nouakchott). */
export function dayOf(instant: string): string {
  return DAY.format(new Date(instant));
}

const CLOCK = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/** « 09:12 » (heure de Nouakchott). */
export function clock(instant: string): string {
  return CLOCK.format(new Date(instant));
}

/** « 4 oct. 17:20 » : historique d'une opération (BO-PC-Operation-Detail). */
export function shortMoment(instant: string): string {
  // L'heure de Nouakchott est UTC+0 : la date ISO de l'instant est celle du jour.
  return `${shortDate(new Date(instant).toISOString().slice(0, 10))} ${clock(instant)}`;
}

/** « 30 septembre » (sans l'année). */
export function dayMonth(isoDate: string): string {
  return DAY_MONTH.format(calendar(isoDate));
}

const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

/** « septembre » pour « 2026-09 ». */
export function monthOnly(month: string): string {
  return MONTH.format(calendar(`${month}-01`));
}

/** « septembre 2026 » pour « 2026-09 ». */
export function monthName(month: string): string {
  return `${monthOnly(month)} ${month.slice(0, 4)}`;
}

/** « de septembre », « d’octobre » pour « 2026-09 », « 2026-10 ». */
export function ofMonth(month: string): string {
  const name = monthOnly(month);
  return /^[aeiouyéèê]/i.test(name) ? `d’${name}` : `de ${name}`;
}

/** Date du jour au format ISO, dans le fuseau de l'appareil. */
export function today(): string {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

/** « 07/10/2026 » */
export function fullDate(isoDate: string): string {
  return isoDate.split('-').reverse().join('/');
}

/** « 07/10 » : colonne étroite d'une liste sur ordinateur (SPEC 011.2, BO-PC-Caisse). */
export function listDate(isoDate: string): string {
  return fullDate(isoDate).slice(0, 5);
}
