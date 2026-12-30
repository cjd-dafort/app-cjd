import { accountRows, categoryRows, grantList, grantRows, shareLabel } from './report-lists';
import { annualReport, grant } from './reports.testing';

describe('Listes des rapports (SPEC 015.3)', () => {
  it('les parts des recettes et des dépenses sont séparées (FR-001)', () => {
    const rows = categoryRows(annualReport());
    expect(rows.map((r) => [r.id, r.percent])).toEqual([
      ['INCOME:Don', 100],
      ['EXPENSE:Cours et fournitures', 75],
      ['EXPENSE:Transport', 25],
    ]);
  });

  it('une part non nulle arrondie à 0 s’affiche « < 1 % »', () => {
    expect(shareLabel({ amount: 3, percent: 0 })).toBe('< 1 %');
    expect(shareLabel({ amount: 0, percent: 0 })).toBe('0 %');
  });

  it('« Soldée » : en cours et tout le reçu dépensé ; les autres statuts sont gardés', () => {
    const statuses = grantRows([
      grant({ remaining: 0 }),
      grant({ received: 0, remaining: 0 }),
      grant({ status: 'GRANTED', remaining: 0 }),
      grant({ status: 'CLOSED', remaining: 0 }),
    ]).map((g) => g.status);
    expect(statuses).toEqual(['SETTLED', 'ONGOING', 'GRANTED', 'CLOSED']);
  });

  it('les clôturées sortent sur demande ; la recherche porte sur le financeur et le projet', async () => {
    let closed = false;
    const rows = grantRows([
      grant({ id: 'a', funder: 'Élan', title: 'Cantine', received: 10 }),
      grant({ id: 'b', status: 'CLOSED', received: 20 }),
    ]);
    const list = grantList(
      () => Promise.resolve(rows),
      () => closed,
    );
    await list.fitted(10);
    expect(await list.exportIds()).toEqual(['a']);
    closed = true;
    expect(await list.exportIds()).toEqual(['b', 'a']);
    list.query.set('elan');
    expect(await list.exportIds()).toEqual(['a']);
    list.query.set('cantine');
    expect(await list.exportIds()).toEqual(['a']);
  });

  it('un compte a pour clé son nom', () => {
    expect(accountRows(annualReport()).map((a) => a.id)).toEqual(['Espèces', 'Banque']);
  });
});
