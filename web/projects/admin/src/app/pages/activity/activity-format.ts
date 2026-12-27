/** « 24 mois », « 10 ans » : au-delà de deux ans, un nombre rond d'années se lit mieux. */
export function duration(months: number): string {
  return months > 24 && months % 12 === 0 ? `${months / 12} ans` : `${months} mois`;
}

const EXACT = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: 'Africa/Nouakchott',
});

/** Date et heure complètes, en infobulle. */
export function exactMoment(iso: string): string {
  return EXACT.format(new Date(iso));
}
