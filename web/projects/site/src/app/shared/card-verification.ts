import { Language } from '../language';

/** Pages de vérification d'une carte (`/fr/verifier…`, `/ar/verifier…`, SPEC 021). */
const VERIFY = /^\/(fr|ar)\/verifier(\/|\?|#|$)/;

export function isCardVerification(url: string): boolean {
  return VERIFY.test(url);
}

/** Page de vérification d'un code venu du QR code ; un code sans caractère utile mène au formulaire seul. */
export function verificationPath(language: Language, code: string): string {
  const clean = code.replace(/[^0-9A-Za-z-]/g, '').slice(0, 32);
  return clean ? `/${language}/verifier/${clean}` : `/${language}/verifier`;
}
