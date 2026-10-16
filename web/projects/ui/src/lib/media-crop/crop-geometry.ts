import { Crop } from '../media.models';

/** Plus grande zone au ratio donné qui tient dans l'image (même calcul que `Recadrage.centre` côté API). */
export function zoneMaximum(
  width: number,
  height: number,
  ratio: '3:2' | '1:1',
): { w: number; h: number } {
  const [rl, rh] = ratio === '3:2' ? [3, 2] : [1, 1];
  if (width * rh >= height * rl) {
    return { w: Math.min(width, Math.round((height * rl) / rh)), h: height };
  }
  return { w: width, h: Math.min(height, Math.round((width * rh) / rl)) };
}

/**
 * Zone en pixels de l'original pour un zoom et une position donnés. La largeur est arrondie, la hauteur en découle
 * pour que le ratio reste exact à un pixel près (l'API le vérifie, FR-006). La position est ramenée dans l'image.
 */
export function computeZone(
  width: number,
  height: number,
  ratio: '3:2' | '1:1',
  zoom: number,
  x: number,
  y: number,
): Crop {
  const max = zoneMaximum(width, height, ratio);
  const [rl, rh] = ratio === '3:2' ? [3, 2] : [1, 1];
  let w = Math.max(32, Math.round(max.w / Math.max(1, zoom)));
  let h = Math.round((w * rh) / rl);
  if (h > height) {
    h = height;
    w = Math.round((h * rl) / rh);
  }
  return {
    x: Math.round(Math.min(Math.max(0, x), width - w)),
    y: Math.round(Math.min(Math.max(0, y), height - h)),
    w,
    h,
  };
}

/** Zoom qui redonne la largeur d'une zone existante (1 = zone maximale). */
export function zoomDeZone(
  width: number,
  height: number,
  ratio: '3:2' | '1:1',
  zone: Crop,
): number {
  return Math.max(1, zoneMaximum(width, height, ratio).w / zone.w);
}
