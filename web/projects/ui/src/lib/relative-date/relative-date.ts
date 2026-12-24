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
const SHORT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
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

/** Jour civil d'un instant à Nouakchott, « 2026-12-24 » : période d'un filtre, clé d'un groupe de jour. */
export function dayKey(date: Date): string {
  return ISO_DAY.format(date);
}

/**
 * Moment d'une activité du journal (SPEC 011.1, FR-012) : comme {@link relativeDate} le jour même et la veille, puis
 * « lundi à 09:12 » jusqu'à 6 jours et « 28 sept. 2026 à 16:02 » au-delà. `grouped` : sous un intitulé de jour déjà
 * passé, l'heure seule suffit.
 */
export function activityMoment(
  iso: string,
  now: Date = new Date(),
  options: { grouped?: boolean } = {},
): string {
  const date = new Date(iso);
  const days = calendarDays(date, now);
  if (days <= 0) {
    return relativeDate(iso, now);
  }
  const hour = HOUR.format(date);
  if (options.grouped) {
    return hour;
  }
  if (days === 1) {
    return `hier à ${hour}`;
  }
  return `${days < 7 ? WEEKDAY.format(date) : SHORT.format(date)} à ${hour}`;
}

/** Intitulé d'un groupe de jour : « Aujourd’hui », « Hier », « Lundi », puis « 28 septembre 2026 ». */
export function dayHeading(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = calendarDays(date, now);
  if (days <= 0) {
    return 'Aujourd’hui';
  }
  if (days === 1) {
    return 'Hier';
  }
  return capitalize(days < 7 ? WEEKDAY.format(date) : FULL.format(date));
}

/** Majuscule initiale (« Il y a 2 h », « Hier à 18:40 », « Lundi »). */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
