/** Fuseau du club : toutes les dates du backoffice s'y lisent (spec technique). */
const ZONE = 'Africa/Nouakchott';
const HOUR = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: ZONE,
});
const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: ZONE });
const FULL = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: ZONE,
});
const ISO_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE });

/** Jours calendaires écoulés entre deux instants, à Nouakchott. */
function calendarDays(from: Date, to: Date): number {
  return Math.round(
    (Date.parse(ISO_DAY.format(to)) - Date.parse(ISO_DAY.format(from))) / 86_400_000,
  );
}

/**
 * Date relative en français (SPEC 011, FR-004) : « à l’instant », « il y a 5 min », « il y a 2 h » le jour même,
 * « hier à 18:40 », le jour de la semaine (« lundi ») jusqu’à 6 jours, puis la date complète (« 12 septembre 2026 »).
 * En minuscules : {@link capitalize} pour un début de ligne.
 */
export function relativeDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = calendarDays(date, now);
  if (days <= 0) {
    const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60_000));
    if (minutes < 1) {
      return 'à l’instant';
    }
    if (minutes < 60) {
      return `il y a ${minutes} min`;
    }
    return `il y a ${Math.floor(minutes / 60)} h`;
  }
  if (days === 1) {
    return `hier à ${HOUR.format(date)}`;
  }
  if (days < 7) {
    return WEEKDAY.format(date);
  }
  return FULL.format(date);
}

/** Majuscule initiale (« Il y a 2 h », « Hier à 18:40 », « Lundi »). */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
