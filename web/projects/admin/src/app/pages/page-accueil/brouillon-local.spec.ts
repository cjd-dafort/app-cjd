import { ContenuAccroche } from './accroche.models';
import { brouillonLocal, CLE_BROUILLON_LOCAL } from './brouillon-local';

const VIDE = { fr: null, ar: null };
const SAISIE: ContenuAccroche = {
  titre: { fr: 'Titre', ar: 'عنوان' },
  motValeur: VIDE,
  intro: VIDE,
  bouton1: VIDE,
  bouton2: VIDE,
  photoId: null,
};

describe('brouillonLocal', () => {
  beforeEach(() => sessionStorage.clear());

  it('sauvegarde puis relit la saisie avec sa version', () => {
    brouillonLocal.sauvegarder({ version: 4, saisie: SAISIE });

    expect(brouillonLocal.lire()).toEqual({ version: 4, saisie: SAISIE });
  });

  it('efface la saisie', () => {
    brouillonLocal.sauvegarder({ version: 4, saisie: SAISIE });

    brouillonLocal.effacer();

    expect(brouillonLocal.lire()).toBeNull();
    expect(sessionStorage.getItem(CLE_BROUILLON_LOCAL)).toBeNull();
  });

  it('ignore un contenu illisible ou incomplet', () => {
    sessionStorage.setItem(CLE_BROUILLON_LOCAL, 'pas du json');
    expect(brouillonLocal.lire()).toBeNull();

    sessionStorage.setItem(CLE_BROUILLON_LOCAL, JSON.stringify({ version: 'x' }));
    expect(brouillonLocal.lire()).toBeNull();
  });

  it('ne casse pas quand le stockage est indisponible', () => {
    const espion = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const lecture = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('bloqué', 'SecurityError');
    });
    const suppression = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('bloqué', 'SecurityError');
    });

    expect(() => brouillonLocal.sauvegarder({ version: 1, saisie: SAISIE })).not.toThrow();
    expect(brouillonLocal.lire()).toBeNull();
    expect(() => brouillonLocal.effacer()).not.toThrow();

    espion.mockRestore();
    lecture.mockRestore();
    suppression.mockRestore();
  });
});
