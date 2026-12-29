/** Titre découpé autour du mot mis en valeur : `avant`, le `mot` (affiché en or) et `apres`. */
export interface TitleCut {
  before: string;
  word: string;
  after: string;
}

/**
 * Découpe le titre autour de la **première occurrence exacte** du mot mis en valeur (R-06). La comparaison se fait
 * après normalisation NFC (un « é » saisi en deux caractères vaut un « é » composé), casse et diacritiques respectés.
 * Renvoie `null` quand il n'y a rien à mettre en valeur (mot vide ou absent du titre) : le titre s'affiche alors en
 * entier. Fonction pure, sans effet de bord, utilisable côté serveur.
 */
export function splitTitle(title: string | null, word: string | null): TitleCut | null {
  if (!title || !word) {
    return null;
  }
  const text = title.normalize('NFC');
  const searches = word.normalize('NFC');
  const position = text.indexOf(searches);
  if (position < 0) {
    return null;
  }
  return {
    before: text.slice(0, position),
    word: searches,
    after: text.slice(position + searches.length),
  };
}
