import { schoolYearLabel, schoolYearOf } from './school-year';

describe('schoolYearOf', () => {
  it('bascule le 1er septembre', () => {
    expect(schoolYearOf('2026-08-31')).toBe(2025);
    expect(schoolYearOf('2026-09-01')).toBe(2026);
    expect(schoolYearOf('2027-01-10')).toBe(2026);
  });

  it('renvoie null pour une date vide ou illisible', () => {
    expect(schoolYearOf('')).toBeNull();
    expect(schoolYearOf(null)).toBeNull();
    expect(schoolYearOf('04/07/2026')).toBeNull();
  });

  it('écrit l’année sur deux millésimes', () => {
    expect(schoolYearLabel(2025)).toBe('2025-2026');
  });
});
