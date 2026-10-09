/** Types alignés sur specs/002-parametres-site/contracts/parametres-api.yaml (lecture publique). */

/** Un paramètre : soit une `valeur` (avec `affichage` pour un téléphone), soit un `repere` provisoire. */
export interface PublicValue {
  value?: string;
  display?: string;
  placeholder?: string;
}

export interface PublicSettings {
  /** Par clé publique ; un paramètre facultatif vide est absent (il ne doit pas s'afficher). */
  settings: Record<string, PublicValue>;
}
