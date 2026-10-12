import { describe, expect, it } from 'vitest';
import { preferredLanguage } from './preferred-language';

describe('preferredLanguage (redirection de « / »)', () => {
  it('redirige vers l’arabe quand il est préféré', () => {
    expect(preferredLanguage('ar')).toBe('ar');
    expect(preferredLanguage('ar-MR,ar;q=0.9,fr;q=0.8')).toBe('ar');
    expect(preferredLanguage('fr;q=0.5, ar;q=0.9')).toBe('ar');
  });

  it('redirige vers le français dans tous les autres cas', () => {
    expect(preferredLanguage('fr-FR,fr;q=0.9,ar;q=0.5')).toBe('fr');
    expect(preferredLanguage('en-US,en;q=0.9')).toBe('fr');
    expect(preferredLanguage('')).toBe('fr');
    expect(preferredLanguage(undefined)).toBe('fr');
    expect(preferredLanguage('*')).toBe('fr');
    expect(preferredLanguage('ar;q=0')).toBe('fr');
    expect(preferredLanguage('n’importe quoi;;;')).toBe('fr');
  });
});
