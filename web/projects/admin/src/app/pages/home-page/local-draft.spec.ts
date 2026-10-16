import { HeroContent } from './hero.models';
import { draftLocal, KEY_DRAFT_LOCAL } from './local-draft';

const EMPTY = { fr: null, ar: null };
const INPUT: HeroContent = {
  title: { fr: 'Titre', ar: 'عنوان' },
  highlightedWord: EMPTY,
  intro: EMPTY,
  button1: EMPTY,
  button2: EMPTY,
  photoId: null,
};

describe('draftLocal', () => {
  beforeEach(() => sessionStorage.clear());

  it('sauvegarde puis relit la saisie avec sa version', () => {
    draftLocal.save({ version: 4, input: INPUT });

    expect(draftLocal.read()).toEqual({ version: 4, input: INPUT });
  });

  it('efface la saisie', () => {
    draftLocal.save({ version: 4, input: INPUT });

    draftLocal.erase();

    expect(draftLocal.read()).toBeNull();
    expect(sessionStorage.getItem(KEY_DRAFT_LOCAL)).toBeNull();
  });

  it('ignore un contenu illisible ou incomplet', () => {
    sessionStorage.setItem(KEY_DRAFT_LOCAL, 'pas du json');
    expect(draftLocal.read()).toBeNull();

    sessionStorage.setItem(KEY_DRAFT_LOCAL, JSON.stringify({ version: 'x' }));
    expect(draftLocal.read()).toBeNull();
  });

  it('ne casse pas quand le stockage est indisponible', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('bloqué', 'SecurityError');
    });
    const deletion = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('bloqué', 'SecurityError');
    });

    expect(() => draftLocal.save({ version: 1, input: INPUT })).not.toThrow();
    expect(draftLocal.read()).toBeNull();
    expect(() => draftLocal.erase()).not.toThrow();

    spy.mockRestore();
    read.mockRestore();
    deletion.mockRestore();
  });
});
