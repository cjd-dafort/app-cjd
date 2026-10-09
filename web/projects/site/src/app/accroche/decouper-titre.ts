/** Titre découpé autour du mot mis en valeur : `avant`, le `mot` (affiché en or) et `apres`. */
export interface TitreDecoupe {
  avant: string;
  mot: string;
  apres: string;
}

/**
 * Découpe le titre autour de la **première occurrence exacte** du mot mis en valeur (R-06). La comparaison se fait
 * après normalisation NFC (un « é » saisi en deux caractères vaut un « é » composé), casse et diacritiques respectés.
 * Renvoie `null` quand il n'y a rien à mettre en valeur (mot vide ou absent du titre) : le titre s'affiche alors en
 * entier. Fonction pure, sans effet de bord, utilisable côté serveur.
 */
export function decouperTitre(titre: string | null, mot: string | null): TitreDecoupe | null {
  if (!titre || !mot) {
    return null;
  }
  const texte = titre.normalize('NFC');
  const cherche = mot.normalize('NFC');
  const position = texte.indexOf(cherche);
  if (position < 0) {
    return null;
  }
  return {
    avant: texte.slice(0, position),
    mot: cherche,
    apres: texte.slice(position + cherche.length),
  };
}
