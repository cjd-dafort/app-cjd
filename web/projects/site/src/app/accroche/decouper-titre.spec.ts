import { decouperTitre } from './decouper-titre';

describe('decouperTitre', () => {
  const TITRE = 'Aidons chaque élève de Dafort à réussir ses examens.';

  it('découpe le titre autour du mot mis en valeur (US2-1)', () => {
    expect(decouperTitre(TITRE, 'réussir')).toEqual({
      avant: 'Aidons chaque élève de Dafort à ',
      mot: 'réussir',
      apres: ' ses examens.',
    });
  });

  it('ne met en valeur que la première occurrence (US2-4)', () => {
    expect(decouperTitre('réussir, toujours réussir', 'réussir')).toEqual({
      avant: '',
      mot: 'réussir',
      apres: ', toujours réussir',
    });
  });

  it('renvoie null quand le mot est vide ou absent : le titre reste entier (US2-3)', () => {
    expect(decouperTitre(TITRE, null)).toBeNull();
    expect(decouperTitre(TITRE, '')).toBeNull();
    expect(decouperTitre(TITRE, 'inconnu')).toBeNull();
    expect(decouperTitre(null, 'réussir')).toBeNull();
    expect(decouperTitre('', 'réussir')).toBeNull();
  });

  it('respecte la casse et les diacritiques', () => {
    expect(decouperTitre(TITRE, 'Réussir')).toBeNull();
    expect(decouperTitre(TITRE, 'reussir')).toBeNull();
    expect(decouperTitre(TITRE, 'eleve')).toBeNull();
  });

  it('considère le même un « é » composé et décomposé (NFC)', () => {
    expect(decouperTitre(TITRE, 'réussir')?.mot).toBe('réussir');
    expect(decouperTitre('réussir ici', 'réussir')).toEqual({ avant: '', mot: 'réussir', apres: ' ici' });
  });

  it('met en valeur le titre entier quand le mot est le titre', () => {
    expect(decouperTitre('Réussir', 'Réussir')).toEqual({ avant: '', mot: 'Réussir', apres: '' });
  });

  it('gère un mot au début, au milieu et à la fin', () => {
    expect(decouperTitre('Aidons à réussir', 'Aidons')).toEqual({ avant: '', mot: 'Aidons', apres: ' à réussir' });
    expect(decouperTitre('Aidons à réussir', 'réussir')).toEqual({ avant: 'Aidons à ', mot: 'réussir', apres: '' });
    expect(decouperTitre('Aidons à réussir', 'à')).toEqual({ avant: 'Aidons ', mot: 'à', apres: ' réussir' });
  });

  it('découpe un titre arabe avec voyelles brèves comme il est saisi', () => {
    const titre = 'لِنُساعِد كل تلميذ على النَّجاح';
    expect(decouperTitre(titre, 'النَّجاح')).toEqual({ avant: 'لِنُساعِد كل تلميذ على ', mot: 'النَّجاح', apres: '' });
    expect(decouperTitre(titre, 'النجاح')).toBeNull(); // sans la chadda et la fatha : ce n'est pas le même texte
  });

  it('traite le mot comme du texte, pas comme une expression régulière', () => {
    expect(decouperTitre('Aidons (vite) les élèves', '(vite)')).toEqual({
      avant: 'Aidons ',
      mot: '(vite)',
      apres: ' les élèves',
    });
    expect(decouperTitre('prix: $5.00', '.*')).toBeNull();
  });
});
