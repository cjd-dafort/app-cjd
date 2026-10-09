import { splitTitle } from './split-title';

describe('splitTitle', () => {
  const TITLE = 'Aidons chaque élève de Dafort à réussir ses examens.';

  it('découpe le titre autour du mot mis en valeur (US2-1)', () => {
    expect(splitTitle(TITLE, 'réussir')).toEqual({
      before: 'Aidons chaque élève de Dafort à ',
      word: 'réussir',
      after: ' ses examens.',
    });
  });

  it('ne met en valeur que la première occurrence (US2-4)', () => {
    expect(splitTitle('réussir, toujours réussir', 'réussir')).toEqual({
      before: '',
      word: 'réussir',
      after: ', toujours réussir',
    });
  });

  it('renvoie null quand le mot est vide ou absent : le titre reste entier (US2-3)', () => {
    expect(splitTitle(TITLE, null)).toBeNull();
    expect(splitTitle(TITLE, '')).toBeNull();
    expect(splitTitle(TITLE, 'inconnu')).toBeNull();
    expect(splitTitle(null, 'réussir')).toBeNull();
    expect(splitTitle('', 'réussir')).toBeNull();
  });

  it('respecte la casse et les diacritiques', () => {
    expect(splitTitle(TITLE, 'Réussir')).toBeNull();
    expect(splitTitle(TITLE, 'reussir')).toBeNull();
    expect(splitTitle(TITLE, 'eleve')).toBeNull();
  });

  it('considère le même un « é » composé et décomposé (NFC)', () => {
    expect(splitTitle(TITLE, 'réussir')?.word).toBe('réussir');
    expect(splitTitle('réussir ici', 'réussir')).toEqual({
      before: '',
      word: 'réussir',
      after: ' ici',
    });
  });

  it('met en valeur le titre entier quand le mot est le titre', () => {
    expect(splitTitle('Réussir', 'Réussir')).toEqual({ before: '', word: 'Réussir', after: '' });
  });

  it('gère un mot au début, au milieu et à la fin', () => {
    expect(splitTitle('Aidons à réussir', 'Aidons')).toEqual({
      before: '',
      word: 'Aidons',
      after: ' à réussir',
    });
    expect(splitTitle('Aidons à réussir', 'réussir')).toEqual({
      before: 'Aidons à ',
      word: 'réussir',
      after: '',
    });
    expect(splitTitle('Aidons à réussir', 'à')).toEqual({
      before: 'Aidons ',
      word: 'à',
      after: ' réussir',
    });
  });

  it('découpe un titre arabe avec voyelles brèves comme il est saisi', () => {
    const title = 'لِنُساعِد كل تلميذ على النَّجاح';
    expect(splitTitle(title, 'النَّجاح')).toEqual({
      before: 'لِنُساعِد كل تلميذ على ',
      word: 'النَّجاح',
      after: '',
    });
    expect(splitTitle(title, 'النجاح')).toBeNull(); // sans la chadda et la fatha : ce n'est pas le même texte
  });

  it('traite le mot comme du texte, pas comme une expression régulière', () => {
    expect(splitTitle('Aidons (vite) les élèves', '(vite)')).toEqual({
      before: 'Aidons ',
      word: '(vite)',
      after: ' les élèves',
    });
    expect(splitTitle('prix: $5.00', '.*')).toBeNull();
  });
});
