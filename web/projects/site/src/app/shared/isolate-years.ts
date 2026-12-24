import { Language } from '../language';

/**
 * En arabe, « 2025-2026 » au milieu d'une phrase s'affiche « 2026-2025 » : chaque exercice est entouré des caractères
 * d'isolation de gauche à droite (U+2066 … U+2069). Texte brut seulement, pas de HTML (research R-10).
 */
export function isolateYears(text: string, language: Language): string {
  return language === 'ar' ? text.replace(/(?<!\d)\d{4}-\d{4}(?!\d)/g, '\u2066$&\u2069') : text;
}
