import {
  lineDetail,
  matches,
  parseAmount,
  reminderMessage,
  scaleSummary,
  searchKey,
  whatsappLink,
} from './dues.models';
import { grid, line } from './dues.testing';

describe('dues.models', () => {
  it('cherche sans tenir compte de la casse ni des accents, et par numéro', () => {
    expect(searchKey('Fatimétou')).toBe('fatimetou');
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, 'FATIME')).toBe(true);
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, '22 33')).toBe(true);
    expect(matches({ name: 'Fatimétou', phone: '22334455' }, 'oumar')).toBe(false);
  });

  it('prépare un lien WhatsApp encodé, avec l’indicatif 222, sans envoi', () => {
    const link = whatsappLink('22334455', reminderMessage('Aminetou', '2026-2027', 500));
    expect(link).toMatch(/^https:\/\/wa\.me\/22222334455\?text=/);
    expect(decodeURIComponent(link!.split('text=')[1])).toContain('exercice 2026-2027');
    expect(whatsappLink('+33612345678', 'x')).toBe('https://wa.me/33612345678?text=x');
    expect(whatsappLink(null, 'x')).toBeNull();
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
