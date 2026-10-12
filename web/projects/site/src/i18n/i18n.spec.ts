import ar from './ar.json';
import fr from './fr.json';

function keys(node: unknown, prefix = ''): string[] {
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) => keys(value, `${prefix}${key}.`));
  }
  return [prefix.slice(0, -1)];
}

describe('dictionnaires FR / AR (constitution I)', () => {
  it('ont exactement les mêmes clés', () => {
    expect(keys(ar).sort()).toEqual(keys(fr).sort());
  });

  it('n’ont aucune valeur vide', () => {
    const empty = (dictionary: unknown) =>
      JSON.stringify(dictionary).includes('""') ? 'valeur vide' : 'ok';
    expect(empty(fr)).toBe('ok');
    expect(empty(ar)).toBe('ok');
  });
});
