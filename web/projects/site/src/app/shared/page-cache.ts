/** Pages d'accueil `/fr` et `/ar` (avec ou sans ancre ni paramètres) : les seules que le serveur laisse mettre en cache. */
const HOME = /^\/(fr|ar)\/?(\?.*)?$/;

/**
 * Une page rendue peut être mise en cache une minute (SPEC 008, FR-015) si c'est `/fr` ou `/ar`, si le rendu a réussi
 * (200) et si le rendu n'a pas déjà choisi sa propre politique (page de maintenance : `no-store`). Un aperçu est traité
 * avant, dans `server.ts`.
 */
export function isCacheablePage(url: string, status: number, headers: Headers): boolean {
  return status === 200 && HOME.test(url) && !headers.has('Cache-Control');
}
