import { capitalize, relativeDate } from './relative-date';

// Nouakchott est en UTC toute l'année : les heures ci-dessous sont aussi les heures locales.
const NOW = new Date('2026-12-14T15:00:00Z'); // lundi 14 décembre 2026, 15:00

describe('relativeDate (FR-004)', () => {
  it('le jour même : à l’instant, minutes, puis heures', () => {
    expect(relativeDate('2026-12-14T14:59:40Z', NOW)).toBe('à l’instant');
    expect(relativeDate('2026-12-14T14:55:00Z', NOW)).toBe('il y a 5 min');
    expect(relativeDate('2026-12-14T13:00:00Z', NOW)).toBe('il y a 2 h');
    expect(relativeDate('2026-12-14T00:10:00Z', NOW)).toBe('il y a 14 h');
  });

  it('la veille : « hier à 18:40 »', () => {
    expect(relativeDate('2026-12-13T18:40:00Z', NOW)).toBe('hier à 18:40');
    expect(relativeDate('2026-12-13T23:59:00Z', NOW)).toBe('hier à 23:59');
  });

  it('jusqu’à 6 jours : le jour de la semaine', () => {
    expect(relativeDate('2026-12-12T10:00:00Z', NOW)).toBe('samedi');
    expect(relativeDate('2026-12-08T10:00:00Z', NOW)).toBe('mardi');
  });

  it('au-delà de 7 jours : la date complète', () => {
    expect(relativeDate('2026-12-07T10:00:00Z', NOW)).toBe('7 décembre 2026');
    expect(relativeDate('2025-09-12T10:00:00Z', NOW)).toBe('12 septembre 2025');
  });

  it('une date dans le futur proche reste « à l’instant »', () => {
    expect(relativeDate('2026-12-14T15:00:30Z', NOW)).toBe('à l’instant');
  });

  it('majuscule initiale pour un début de ligne', () => {
    expect(capitalize('il y a 2 h')).toBe('Il y a 2 h');
    expect(capitalize('lundi')).toBe('Lundi');
    expect(capitalize('à l’instant')).toBe('À l’instant');
  });
});
