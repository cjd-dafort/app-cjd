/** Dimensions de la planche BO-PC-Caisse, en pixels. */
export const ROW_HEIGHT = 44;
/** Onglets (47), recherche et filtres (54), titres de colonnes (38), pied (50) et bordure de la carte (2). */
export const LIST_CHROME = 191;
const MINIMUM = 3;
/** Sans mesure possible (rendu serveur, tests) : une page ordinaire. */
export const DEFAULT_ROWS = 10;

/** Nombre de lignes entières qui tiennent dans la hauteur de la zone de travail, jamais moins de 3. */
export function fitRows(height: number): number {
  return Math.max(MINIMUM, Math.floor((height - LIST_CHROME) / ROW_HEIGHT));
}

/** Suit la hauteur d'un élément et donne le nombre de lignes, tout de suite puis à chaque changement. */
export function watchFit(element: HTMLElement, changed: (rows: number) => void): () => void {
  if (typeof ResizeObserver === 'undefined') {
    changed(DEFAULT_ROWS);
    return () => undefined;
  }
  let last = 0;
  const measure = () => {
    // Élément masqué : on garde la dernière mesure.
    if (!element.clientHeight) {
      return;
    }
    const rows = fitRows(element.clientHeight);
    if (rows !== last) {
      last = rows;
      changed(rows);
    }
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  return () => observer.disconnect();
}
