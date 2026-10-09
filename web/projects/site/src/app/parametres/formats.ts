/** Fonctions pures d'affichage des paramètres (SPEC 002). Testées dans `formats.spec.ts`. */

/** Ne garde que les chiffres : `22 33 44 55` devient `22334455`. */
export function chiffresSeuls(numero: string): string {
  return numero.replace(/\D/g, '');
}

/** `22334455` devient `22 33 44 55` ; toute autre valeur est rendue telle quelle. */
export function grouperNumero(numero: string): string {
  return /^\d{8}$/.test(numero) ? numero.replace(/(\d{2})(?=\d)/g, '$1 ') : numero;
}

/**
 * Lien « Écrire sur WhatsApp » construit sur le téléphone principal (FR-010) : `https://wa.me/222` + 8 chiffres.
 * `null` quand le téléphone est absent ou n'a pas 8 chiffres : le lien doit alors être masqué.
 */
export function lienWhatsApp(telephone: string | null | undefined): string | null {
  const chiffres = telephone ? chiffresSeuls(telephone) : '';
  return /^\d{8}$/.test(chiffres) ? `https://wa.me/222${chiffres}` : null;
}

/** N'accepte comme lien que les adresses `https://` : tout le reste ne doit pas devenir un lien cliquable. */
export function lienSur(adresse: string | null | undefined): string | null {
  return adresse && /^https:\/\/[^\s]+$/i.test(adresse) ? adresse : null;
}
