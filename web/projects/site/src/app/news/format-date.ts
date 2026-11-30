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
