/**
 * Bloc « Qui sommes-nous » dans la langue demandée (specs/008-site-public/contracts/about-api.yaml). Un texte vide est
 * `null` : le site affiche un repère (titre, présentation, vision) ou masque l'élément (zone d'action), jamais le texte
 * de l'autre langue (constitution V, FR-010). `missions` ne contient que les libellés renseignés dans la langue.
 */
export interface AboutDisplay {
  title: string | null;
  presentation: string | null;
  vision: string | null;
  actionArea: string | null;
  missions: string[];
}

/** Bloc sans aucune donnée : API injoignable ou première mise en ligne. */
export const ABOUT_EMPTY: AboutDisplay = {
  title: null,
  presentation: null,
  vision: null,
  actionArea: null,
  missions: [],
};

/** Propriétés de premier niveau, pour le test de contrat. */
export const FIELDS_ABOUT = ['title', 'presentation', 'vision', 'actionArea', 'missions'] as const;
