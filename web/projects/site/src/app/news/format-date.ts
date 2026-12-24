import { Language } from '../language';

const FORMATS: Partial<Record<Language, Intl.DateTimeFormat>> = {};

/** « 24 août 2026 » / « 24 أغسطس 2026 » : chiffres latins, date sans fuseau (date affichée choisie par l'éditeur). */
export function formatNewsDate(isoDate: string, language: Language): string {
  const format = (FORMATS[language] ??= new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    numberingSystem: 'latn',
    timeZone: 'UTC',
  }));
  return format.format(new Date(`${isoDate}T00:00:00Z`));
}

const MOMENTS: Partial<Record<Language, [Intl.DateTimeFormat, Intl.DateTimeFormat]>> = {};

/** Date longue et heure sur 24 h (« 10:24 ») d'un instant, à l'heure de Nouakchott ; à assembler par le dictionnaire. */
export function formatMoment(
  isoInstant: string,
  language: Language,
): { date: string; time: string } {
  const timeZone = 'Africa/Nouakchott';
  const [date, time] = (MOMENTS[language] ??= [
    new Intl.DateTimeFormat(language, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      numberingSystem: 'latn',
      timeZone,
    }),
    new Intl.DateTimeFormat(language, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      numberingSystem: 'latn',
      timeZone,
    }),
  ]);
  const instant = new Date(isoInstant);
  return { date: date.format(instant), time: time.format(instant) };
}
