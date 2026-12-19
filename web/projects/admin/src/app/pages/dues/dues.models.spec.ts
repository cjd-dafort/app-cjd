import {
  dueFor,
  lineDetail,
  matches,
  monthList,
  parseAmount,
  partialNotice,
  periodLabel,
  scaleSummary,
  searchKey,
} from './dues.models';
import { grid, line } from './dues.testing';

describe('dues.models', () => {
  it('cherche sans tenir compte de la casse ni des accents, et par numéro', () => {
    expect(searchKey('Fatimétou')).toBe('fatimetou');
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, 'FATIME')).toBe(true);
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, '22 33')).toBe(true);
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, 'oumar')).toBe(false);
  });

  it('nomme les périodes et calcule leur reste', () => {
    expect(periodLabel([], 2026)).toBe('Aucune période choisie');
    expect(periodLabel([1], 2026)).toBe('Octobre 2026');
    expect(periodLabel([4], 2026)).toBe('Janvier 2027');
    expect(periodLabel([0, 1, 2], 2026)).toBe('3 mois : septembre → novembre');
    expect(periodLabel([0, 2], 2026)).toBe('2 mois : sept. et nov.');
    expect(monthList([0, 1, 2, 3])).toBe('sept. à déc.');
    const l = line({ months: grid('PAID', 'PARTIAL', 'DUE') });
    expect(dueFor(l, [1, 2])).toBe(700);
  });

  it('annonce le premier mois non soldé d’un paiement partiel', () => {
    const l = line({ months: grid('DUE', 'DUE', 'DUE') });
    expect(partialNotice(l, [0, 1, 2], 700)).toEqual({
      month: 'octobre',
      partial: true,
      remaining: 800,
    });
    expect(partialNotice(l, [0, 1], 500)).toEqual({
      month: 'octobre',
      partial: false,
      remaining: 500,
    });
    expect(partialNotice(l, [0, 1], 1000)).toBeNull();
  });

  it('décrit la situation du mois comme la maquette', () => {
    expect(lineDetail(line())).toBe(
      'Doit sept. et oct. · 1\u202f000 MRU'.replace(
        '\u202f',
        (1000).toLocaleString('fr-FR').slice(1, 2),
      ),
    );
    expect(
      lineDetail(
        line({
          status: 'PARTIAL',
          paid: 800,
          dueMonths: [1],
          remainingDue: 200,
          months: grid('PAID', 'PARTIAL'),
        }),
      ),
    ).toBe('Reste 200 MRU sur oct.');
    // Un mois entamé suivi d'autres mois dus : le total, pas le seul reste du mois.
    expect(lineDetail(line({ status: 'PARTIAL', dueMonths: [1, 2], remainingDue: 700 }))).toContain(
      'Doit oct. et nov. · 700',
    );
    expect(lineDetail(line({ status: 'UP_TO_DATE', paidThrough: 3 }))).toBe('Payé jusqu’à déc.');
    expect(lineDetail(line({ status: 'EXEMPT', customReason: null }))).toBe('Décision du bureau');
  });

  it('résume le barème et lit un montant entier positif', () => {
    const amounts = { STUDENT: 200, ACTIVE_MEMBER: 500, BOARD: null, SUPPORTER: null };
    expect(scaleSummary({ graceDays: 30, amounts })).toBe('200 à 500 MRU');
    expect(scaleSummary({ graceDays: 30, amounts: { ...amounts, STUDENT: 500 } })).toBe('500 MRU');
    expect(
      scaleSummary({
        graceDays: 30,
        amounts: { STUDENT: null, ACTIVE_MEMBER: null, BOARD: null, SUPPORTER: null },
      }),
    ).toContain('À CONFIRMER');
    expect(parseAmount('1 500')).toBe(1500);
    for (const wrong of ['', '0', '-5', '12,5', 'abc']) {
      expect(parseAmount(wrong)).toBeNull();
    }
  });
});
