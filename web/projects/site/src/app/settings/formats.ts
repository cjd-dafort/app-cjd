/** Fonctions pures d'affichage des paramètres (SPEC 002). Testées dans `formats.spec.ts`. */

/** Ne garde que les chiffres : `22 33 44 55` devient `22334455`. */
export function digitsOnly(number: string): string {
  return number.replace(/\D/g, '');
}

/** `22334455` devient `22 33 44 55` ; toute autre valeur est rendue telle quelle. */
export function groupNumber(number: string): string {
  return /^\d{8}$/.test(number) ? number.replace(/(\d{2})(?=\d)/g, '$1 ') : number;
}

/** Indicatif téléphonique de la Mauritanie : les numéros des paramètres ont 8 chiffres, sans indicatif (SPEC 002). */
export const COUNTRY_CODE = '222';

/**
 * Lien « Écrire sur WhatsApp » construit sur le téléphone principal (FR-010) : `https://wa.me/222` + 8 chiffres, avec
 * un message prérempli (dans la langue de la page) s'il est fourni. `null` quand le téléphone est absent ou n'a pas
 * 8 chiffres : le lien doit alors être masqué.
 */
export function linkWhatsApp(
  phone: string | null | undefined,
  message?: string | null,
): string | null {
  const digits = phone ? digitsOnly(phone) : '';
  if (!/^\d{8}$/.test(digits)) {
    return null;
  }
  const base = `https://wa.me/${COUNTRY_CODE}${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** N'accepte comme lien que les adresses `https://` : tout le reste ne doit pas devenir un lien cliquable. */
export function linkOn(address: string | null | undefined): string | null {
  return address && /^https:\/\/[^\s]+$/i.test(address) ? address : null;
}
