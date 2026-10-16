import { Language } from '../language';

/**
 * Langue de redirection de « / » d'après l'en-tête `Accept-Language` (SPEC 008, US1) : `ar` seulement si l'arabe est la
 * langue préférée du navigateur (la plus forte pondération `q`, la première en cas d'égalité), sinon `fr`.
 */
export function preferredLanguage(acceptLanguage: string | undefined): Language {
  const choices = (acceptLanguage ?? '')
    .split(',')
    .map((part, index) => {
      const [tag, ...parameters] = part.trim().split(';');
      const weight = parameters.map((p) => /^\s*q\s*=\s*([\d.]+)\s*$/i.exec(p)?.[1]).find(Boolean);
      return {
        primary: tag.trim().toLowerCase().split('-')[0],
        q: weight ? Number(weight) : 1,
        index,
      };
    })
    .filter(
      (choice) =>
        choice.primary && choice.primary !== '*' && Number.isFinite(choice.q) && choice.q > 0,
    )
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return choices[0]?.primary === 'ar' ? 'ar' : 'fr';
}
