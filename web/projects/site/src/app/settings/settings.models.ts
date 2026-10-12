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

/** Valeur renseignée d'un paramètre public, ou `null` s'il est vide ou absent (jamais le repère). */
export function valueOf(settings: PublicSettings, key: string): string | null {
  return settings.settings[key]?.value ?? null;
}

/** Forme affichable d'un paramètre : téléphone groupé, sinon la valeur. */
export function displayOf(settings: PublicSettings, key: string): string | null {
  const item = settings.settings[key];
  return item?.display ?? item?.value ?? null;
}

/** Repère provisoire d'un paramètre obligatoire vide (`[NUMÉRO BANKILY]`…), ou `null`. */
export function placeholderOf(settings: PublicSettings, key: string): string | null {
  return settings.settings[key]?.placeholder ?? null;
}

/** Paramètres vides : API injoignable ou première mise en ligne. */
export const SETTINGS_EMPTY: PublicSettings = { settings: {} };
