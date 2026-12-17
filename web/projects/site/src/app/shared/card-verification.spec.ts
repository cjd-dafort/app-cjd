import { describe, expect, it } from 'vitest';
import { isCardVerification, verificationPath } from './card-verification';

describe('card-verification (SPEC 021)', () => {
  it('reconnaît les pages de vérification, pas les autres', () => {
    expect(isCardVerification('/fr/verifier')).toBe(true);
    expect(isCardVerification('/ar/verifier/K7QF3M9PX2TA')).toBe(true);
    expect(isCardVerification('/fr/verifier?x=1')).toBe(true);
    expect(isCardVerification('/fr')).toBe(false);
    expect(isCardVerification('/fr/verifierX')).toBe(false);
    expect(isCardVerification('/en/verifier')).toBe(false);
  });

  it('construit la page du code dans la langue, sans caractère étranger au code', () => {
    expect(verificationPath('ar', 'K7QF-3M9P-X2TA')).toBe('/ar/verifier/K7QF-3M9P-X2TA');
    expect(verificationPath('fr', '<script>')).toBe('/fr/verifier/script');
    expect(verificationPath('fr', '%%%')).toBe('/fr/verifier');
  });
});
