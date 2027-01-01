/** Ce que la carte imprime (SPEC 021, FR-003). `code` et `qr` sont nuls tant que la carte n'est pas générée. */
export interface UiCardHolder {
  name: string;
  initials: string;
  categoryLabel: string;
  memberNumber: string;
  /** Date de fin de validité, déjà au format jj/mm/aaaa. */
  validUntil: string;
  fiscalYearLabel: string;
  code: string | null;
  qr: { size: number; path: string } | null;
  photoUrl: string | null;
  /** Aperçu d'un cadrage pas encore enregistré : place l'image d'origine dans l'emplacement (SPEC 021.2). */
  photoStyle?: Record<string, string>;
}

/** Coordonnées du club (paramètres du site) ; une valeur absente vaut « [À CONFIRMER] ». */
export interface UiCardClub {
  nameFr: string;
  nameAr: string;
  receipt: string;
  phone: string;
  domain: string;
  logoUrl: string | null;
}
