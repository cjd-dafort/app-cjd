import { depuis } from './activite';

describe('depuis', () => {
  const maintenant = new Date('2026-10-08T12:00:00Z');
  const il = (minutes: number) => new Date(maintenant.getTime() - minutes * 60_000).toISOString();

  it('jamais connecté quand il n\'y a pas de date', () => {
    expect(depuis(null, maintenant)).toBe('jamais connecté');
  });

  it('exprime l\'écart en minutes, heures puis jours', () => {
    expect(depuis(il(0), maintenant)).toBe('à l’instant');
    expect(depuis(il(5), maintenant)).toBe('il y a 5 min');
    expect(depuis(il(60), maintenant)).toBe('il y a 1 h');
    expect(depuis(il(120), maintenant)).toBe('il y a 2 h');
    expect(depuis(il(24 * 60), maintenant)).toBe('hier');
    expect(depuis(il(3 * 24 * 60), maintenant)).toBe('il y a 3 j');
  });
});
