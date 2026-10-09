/** Fonctions pures d'affichage des paramètres (SPEC 002). Testées dans `formats.spec.ts`. */

/** Ne garde que les chiffres : `22 33 44 55` devient `22334455`. */
export function digitsOnly(number: string): string {
  return number.replace(/\D/g, '');
}

/** `22334455` devient `22 33 44 55` ; toute autre valeur est rendue telle quelle. */
export function groupNumber(number: string): string {
  return /^\d{8}$/.test(number) ? number.replace(/(\d{2})(?=\d)/g, '$1 ') : number;
}

/**
 * Lien « Écrire sur WhatsApp » construit sur le téléphone principal (FR-010) : `https://wa.me/222` + 8 chiffres.
 * `null` quand le téléphone est absent ou n'a pas 8 chiffres : le lien doit alors être masqué.
 */
export function linkWhatsApp(phone: string | null | undefined): string | null {
  const digits = phone ? digitsOnly(phone) : '';
  return /^\d{8}$/.test(digits) ? `https://wa.me/222${digits}` : null;
}

/** N'accepte comme lien que les adresses `https://` : tout le reste ne doit pas devenir un lien cliquable. */
export function linkOn(address: string | null | undefined): string | null {
  return address && /^https:\/\/[^\s]+$/i.test(address) ? address : null;
}
