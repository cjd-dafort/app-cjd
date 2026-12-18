/** Réponse de `GET /api/public/cards/{code}` (SPEC 021, contrat public). */
export type CardStatus = 'VALID' | 'EXPIRED' | 'REVOKED' | 'REPLACED' | 'NOT_FOUND';

export interface PublicCard {
  printedName: string;
  memberNumber: string;
  category: string | null;
  /** Libellés de la catégorie ; nul sans catégorie. */
  categoryLabel: { fr: string; ar: string } | null;
  /** Date ISO (aaaa-mm-jj). */
  validUntil: string;
  hasPhoto: boolean;
}

export interface CardVerification {
  status: CardStatus;
  card: PublicCard | null;
}

/** Résultat affiché : la réponse de l'API, ou trop de vérifications (429), ou API injoignable. */
export type VerifyOutcome = (
  { kind: 'result'; verification: CardVerification } | { kind: 'limited' } | { kind: 'unavailable' }
) & {
  code: string;
  /** Moment de la vérification (ISO) : en-tête `Date` de l'API, identique au serveur et à l'hydratation. */
  checkedAt: string;
};

/** Code tel que saisi : majuscules, sans séparateur ; O → 0, I et L → 1 (comme l'API). */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

/** Forme affichée XXXX-XXXX-XXXX quand le code a 12 caractères, sinon la saisie en majuscules. */
export function displayCode(input: string): string {
  const code = normalizeCode(input);
  return code.length === 12
    ? `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`
    : input.toUpperCase().slice(0, 32);
}

export const STATUS_KEYS: Record<CardStatus, string> = {
  VALID: 'valid',
  EXPIRED: 'expired',
  REVOKED: 'revoked',
  REPLACED: 'replaced',
  NOT_FOUND: 'notFound',
};
