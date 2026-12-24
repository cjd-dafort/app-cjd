import { isolateYears } from './isolate-years';

describe('isolateYears (FR-007)', () => {
  it('isole chaque exercice dans une phrase arabe', () => {
    expect(isolateYears('للسنة 2025-2026 ثم 2026-2027.', 'ar')).toBe(
      'للسنة \u20662025-2026\u2069 ثم \u20662026-2027\u2069.',
    );
  });

  it('laisse le texte français tel quel', () => {
    expect(isolateYears('Exercice 2025-2026.', 'fr')).toBe('Exercice 2025-2026.');
  });

  it('ne touche pas aux autres nombres', () => {
    const text = 'الرمز 12345-6789 و588 000 و2025';
    expect(isolateYears(text, 'ar')).toBe(text);
  });
});
