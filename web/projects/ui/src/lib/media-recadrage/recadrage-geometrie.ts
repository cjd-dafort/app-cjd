import { Recadrage } from '../media.models';

/** Plus grande zone au ratio donné qui tient dans l'image (même calcul que `Recadrage.centre` côté API). */
export function zoneMaximale(
  largeur: number,
  hauteur: number,
  ratio: '3:2' | '1:1',
): { l: number; h: number } {
  const [rl, rh] = ratio === '3:2' ? [3, 2] : [1, 1];
  if (largeur * rh >= hauteur * rl) {
    return { l: Math.min(largeur, Math.round((hauteur * rl) / rh)), h: hauteur };
  }
  return { l: largeur, h: Math.min(hauteur, Math.round((largeur * rh) / rl)) };
}

/**
 * Zone en pixels de l'original pour un zoom et une position donnés. La largeur est arrondie, la hauteur en découle
 * pour que le ratio reste exact à un pixel près (l'API le vérifie, FR-006). La position est ramenée dans l'image.
 */
export function calculerZone(
  largeur: number,
  hauteur: number,
  ratio: '3:2' | '1:1',
  zoom: number,
  x: number,
  y: number,
): Recadrage {
  const max = zoneMaximale(largeur, hauteur, ratio);
  const [rl, rh] = ratio === '3:2' ? [3, 2] : [1, 1];
  let l = Math.max(32, Math.round(max.l / Math.max(1, zoom)));
  let h = Math.round((l * rh) / rl);
  if (h > hauteur) {
    h = hauteur;
    l = Math.round((h * rl) / rh);
  }
  return {
    x: Math.round(Math.min(Math.max(0, x), largeur - l)),
    y: Math.round(Math.min(Math.max(0, y), hauteur - h)),
    l,
    h,
  };
}

/** Zoom qui redonne la largeur d'une zone existante (1 = zone maximale). */
export function zoomDeZone(
  largeur: number,
  hauteur: number,
  ratio: '3:2' | '1:1',
  zone: Recadrage,
): number {
  return Math.max(1, zoneMaximale(largeur, hauteur, ratio).l / zone.l);
}
