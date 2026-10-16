import { since } from './activity';

describe('since', () => {
  const now = new Date('2026-10-08T12:00:00Z');
  const il = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

  it("jamais connecté quand il n'y a pas de date", () => {
    expect(since(null, now)).toBe('jamais connecté');
  });

  it("exprime l'écart en minutes, heures puis jours", () => {
    expect(since(il(0), now)).toBe('à l’instant');
    expect(since(il(5), now)).toBe('il y a 5 min');
    expect(since(il(60), now)).toBe('il y a 1 h');
    expect(since(il(120), now)).toBe('il y a 2 h');
    expect(since(il(24 * 60), now)).toBe('hier');
    expect(since(il(3 * 24 * 60), now)).toBe('il y a 3 j');
  });
});
