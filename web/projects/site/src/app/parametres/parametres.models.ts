/** Types alignés sur specs/002-parametres-site/contracts/parametres-api.yaml (lecture publique). */

/** Un paramètre : soit une `valeur` (avec `affichage` pour un téléphone), soit un `repere` provisoire. */
export interface ValeurPublique {
  valeur?: string;
  affichage?: string;
  repere?: string;
}

export interface ParametresPublics {
  /** Par clé publique ; un paramètre facultatif vide est absent (il ne doit pas s'afficher). */
  parametres: Record<string, ValeurPublique>;
}
