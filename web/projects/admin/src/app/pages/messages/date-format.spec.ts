import { describe, expect, it } from 'vitest';
import { longDate, shortDate } from './date-format';

const NOW = new Date('2026-10-12T12:00:00Z');

describe('date-format', () => {
  it('liste : l’heure aujourd’hui, « Hier », le jour de la semaine, puis la date', () => {
    expect(shortDate('2026-10-12T10:24:00Z', NOW)).toBe('10:24');
    expect(shortDate('2026-10-11T23:59:00Z', NOW)).toBe('Hier');
    expect(shortDate('2026-10-09T10:24:00Z', NOW)).toMatch(/^Ven/);
    expect(shortDate('2026-09-12T10:24:00Z', NOW)).toMatch(/12\s+sept/);
  });

  it('fiche : aujourd’hui, hier, puis la date', () => {
    expect(longDate('2026-10-12T10:24:00Z', NOW)).toBe('aujourd’hui à 10:24');
    expect(longDate('2026-10-11T10:24:00Z', NOW)).toBe('hier à 10:24');
    expect(longDate('2026-09-12T10:24:00Z', NOW)).toMatch(/^le 12\s+sept\.? à 10:24$/);
  });
});
