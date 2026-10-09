import { estApercu } from './apercu-url';

describe('estApercu', () => {
  it('reconnaît le paramètre d’aperçu', () => {
    expect(estApercu('/fr?apercu=abc.def')).toBe(true);
    expect(estApercu('/ar?lang=x&apercu=abc')).toBe(true);
    expect(estApercu('/fr?apercu=')).toBe(true);
  });

  it('reconnaît un nom de paramètre encodé (contournement des en-têtes)', () => {
    expect(estApercu('/fr?%61percu=abc')).toBe(true);
    expect(estApercu('/fr?%41percu=abc')).toBe(false); // « Apercu » n'est pas « apercu » : l'API l'ignore aussi
  });

  it('ignore les adresses sans aperçu, même si le mot apparaît ailleurs', () => {
    expect(estApercu('/fr')).toBe(false);
    expect(estApercu('/fr?autre=apercu')).toBe(false);
    expect(estApercu('/apercu/fr')).toBe(false);
  });
});
