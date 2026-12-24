import { periodRange } from './period';

const at = (day: string) => new Date(`${day}T12:00:00Z`);

describe('Périodes du journal (SPEC 011.1, FR-016)', () => {
  it('7 et 30 jours, aujourd’hui compris', () => {
    expect(periodRange('DAYS_7', at('2026-12-24'))).toEqual({
      from: '2026-12-18',
      to: '2026-12-24',
    });
    expect(periodRange('DAYS_30', at('2026-12-24'))).toEqual({
      from: '2026-11-25',
      to: '2026-12-24',
    });
    expect(periodRange('DAYS_7', at('2027-01-03')).from).toBe('2026-12-28');
  });

  it('3 et 12 mois : même jour du mois', () => {
    expect(periodRange('MONTHS_3', at('2026-12-24')).from).toBe('2026-09-24');
    expect(periodRange('MONTHS_12', at('2026-12-24')).from).toBe('2025-12-24');
    expect(periodRange('MONTHS_3', at('2027-02-10')).from).toBe('2026-11-10');
  });

  it('fin de mois : dernier jour du mois plus court', () => {
    expect(periodRange('MONTHS_3', at('2026-05-31')).from).toBe('2026-02-28');
    expect(periodRange('MONTHS_12', at('2028-02-29')).from).toBe('2027-02-28');
  });

  it('jour de Nouakchott (UTC), quel que soit le fuseau du navigateur', () => {
    expect(periodRange('DAYS_7', new Date('2026-12-24T23:59:59Z')).to).toBe('2026-12-24');
    expect(periodRange('DAYS_7', new Date('2026-12-25T00:00:00Z')).to).toBe('2026-12-25');
  });

  it('tout le journal : aucune borne', () => {
    expect(periodRange('ALL')).toEqual({ from: '', to: '' });
  });
});
