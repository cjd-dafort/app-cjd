import { footerSections, navSections } from './nav-sections';

describe('navigation de la page', () => {
  it('liste les sections de l’en-tête dans l’ordre, sans « Transparence » par défaut', () => {
    expect(navSections(false).map((s) => s.id)).toEqual([
      'findings',
      'actions',
      'about',
      'team',
      'contact',
    ]);
  });

  it('ajoute « Transparence » avant « Contact » seulement si un bilan est publié (FR-013)', () => {
    expect(navSections(true).map((s) => s.id)).toEqual([
      'findings',
      'actions',
      'about',
      'team',
      'transparency',
      'contact',
    ]);
  });

  it('donne au pied de page ses quatre liens', () => {
    expect(footerSections().map((s) => s.id)).toEqual(['findings', 'actions', 'about', 'donation']);
  });
});
