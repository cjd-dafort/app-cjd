/** Une entrée de navigation : l'ancre de la section et la clé de son libellé dans les dictionnaires. */
export interface NavSection {
  id: string;
  labelKey: string;
}

/**
 * Sections présentes dans la page, dans l'ordre de l'en-tête (FR-009). Aucun lien ne mène à une section absente :
 * « Transparence » n'apparaît que si un bilan est publié (FR-013, SPEC 015).
 */
export function navSections(hasTransparency: boolean): NavSection[] {
  return [
    { id: 'findings', labelKey: 'nav.findings' },
    { id: 'actions', labelKey: 'nav.actions' },
    { id: 'about', labelKey: 'nav.about' },
    { id: 'team', labelKey: 'nav.team' },
    ...(hasTransparency ? [{ id: 'transparency', labelKey: 'nav.transparency' }] : []),
    { id: 'contact', labelKey: 'nav.contact' },
  ];
}

/** Liens du pied de page (FR-009). */
export function footerSections(): NavSection[] {
  return [
    { id: 'findings', labelKey: 'nav.findings' },
    { id: 'actions', labelKey: 'nav.actions' },
    { id: 'about', labelKey: 'nav.about' },
    { id: 'donation', labelKey: 'footer.support' },
  ];
}
