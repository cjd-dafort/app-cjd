/**
 * Vrai si l'adresse porte le paramètre d'aperçu. L'adresse est analysée (et non cherchée comme du texte) : un nom de
 * paramètre encodé (`%61percu`) est décodé par Angular et activerait l'aperçu sans les en-têtes de protection
 * (`Cache-Control: no-store`, `X-Robots-Tag`, `Referrer-Policy`) posés par le serveur de rendu.
 */
export function isPreview(url: string): boolean {
  try {
    return new URL(url, 'http://localhost').searchParams.has('preview');
  } catch {
    return /preview/i.test(url);
  }
}
