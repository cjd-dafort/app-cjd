/** Modèle commun des listes du backoffice sur ordinateur (SPEC 011.2, BO-PC-Caisse). */

export type SortDirection = 'asc' | 'desc';

/** Colonne masquée en premier quand la place manque : `optional`, puis `secondary` ; `primary` reste toujours. */
export type ListColumnPriority = 'primary' | 'compact' | 'secondary' | 'optional';

export interface ListColumn {
  key: string;
  label: string;
  /** Largeur : pourcentage du tableau, taille fixe (« 9rem ») si la valeur ne doit pas être coupée, `auto` pour le reste. */
  width: string;
  /** Largeur quand la carte est étroite (fiche ouverte), si elle diffère. */
  narrowWidth?: string;
  sortable?: boolean;
  align?: 'start' | 'end';
  priority?: ListColumnPriority;
  /** Colonne qui nomme la ligne : titre de ligne et bouton qui ouvre la fiche. Une seule par liste. */
  title?: boolean;
}

/** Onglet rapide avec le nombre de lignes de tout le résultat ; le premier est « Toutes ». */
export interface ListTab {
  key: string;
  label: string;
  count: number | null;
}

/** Filtre en liste ; la valeur vide signifie « aucun filtre » et affiche le nom du filtre. */
export interface ListFilter {
  key: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}

/** Action de la barre de sélection. */
export interface ListAction {
  key: string;
  label: string;
}

/** Lignes par page ; `auto` : autant que la hauteur le permet. */
export type ListPageSize = 'auto' | 10 | 25 | 50;

export type ListStatus = 'loading' | 'ready' | 'error';

export type ListExportFormat = 'xlsx' | 'pdf';
