const ZONE = 'Africa/Nouakchott';
const HOUR = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: ZONE,
});
const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: ZONE });
const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: ZONE });
const ISO_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE });

function daysBetween(from: Date, to: Date): number {
  const a = Date.parse(ISO_DAY.format(from));
  const b = Date.parse(ISO_DAY.format(to));
  return Math.round((b - a) / 86_400_000);
}

/** Date courte de la liste : l'heure aujourd'hui, « Hier », le jour de la semaine, puis « 12 sept. ». */
export function shortDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = daysBetween(date, now);
  if (days <= 0) {
    return HOUR.format(date);
  }
  if (days === 1) {
    return 'Hier';
  }
  if (days < 7) {
    const day = WEEKDAY.format(date);
    return day.charAt(0).toUpperCase() + day.slice(1);
  }
  return DAY.format(date);
}

/** « aujourd'hui à 10:24 », « hier à 10:24 » ou « le 12 sept. à 10:24 » (fiche d'un message). */
export function longDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = daysBetween(date, now);
  const hour = HOUR.format(date);
  if (days <= 0) {
    return `aujourd’hui à ${hour}`;
  }
  return days === 1 ? `hier à ${hour}` : `le ${DAY.format(date)} à ${hour}`;
}

const LONG_WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: ZONE });

/** Colonne « Reçu » de l'ordinateur : « Aujourd’hui à 10:24 », « Hier », « Lundi », « 12 sept. ». */
export function receivedLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = daysBetween(date, now);
  if (days <= 0) {
    return `Aujourd’hui à ${HOUR.format(date)}`;
  }
  if (days > 1 && days < 7) {
    const day = LONG_WEEKDAY.format(date);
    return day.charAt(0).toUpperCase() + day.slice(1);
  }
  return shortDate(iso, now);
}
