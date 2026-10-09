import { isPreview } from './preview-url';

describe('isPreview', () => {
  it('reconnaît le paramètre d’aperçu', () => {
    expect(isPreview('/fr?preview=abc.def')).toBe(true);
    expect(isPreview('/ar?lang=x&preview=abc')).toBe(true);
    expect(isPreview('/fr?preview=')).toBe(true);
  });

  it('reconnaît un nom de paramètre encodé (contournement des en-têtes)', () => {
    expect(isPreview('/fr?%70review=abc')).toBe(true);
    expect(isPreview('/fr?%50review=abc')).toBe(false); // « Preview » n'est pas « preview » : l'API l'ignore aussi
  });

  it('ignore les adresses sans aperçu, même si le mot apparaît ailleurs', () => {
    expect(isPreview('/fr')).toBe(false);
    expect(isPreview('/fr?other=apercu')).toBe(false);
    expect(isPreview('/preview/fr')).toBe(false);
  });
});
