import { Crop, Ratio } from '../media.models';

/** Zoom maximal de l'écran de recadrage : 300 % (SPEC 003.1, FR-004). */
export const ZOOM_MAX = 3;
/** Largeur minimale d'une zone, en pixels de l'original (SPEC 003, R-08 ; contrôlée aussi par l'API). */
export const WIDTH_MIN = 32;
/** Photo d'une carte de membre, seul format 4:5 : l'API exige 64 px (SPEC 021.2). */
const PORTRAIT_WIDTH_MIN = 64;
/** En dessous de cette largeur, l'image servie par défaut au site (960 px) serait agrandie (SPEC 003.1, FR-010). */
export const WIDTH_SHARP = 960;

/** Largeur et hauteur d'un format : `16:9` → `[16, 9]`. */
export function ratioParts(ratio: Ratio): [number, number] {
  const [w, h] = ratio.split(':').map(Number);
  return [w, h];
}

/** Plus grande zone au format donné qui tient dans l'image (même calcul que `Crop.center` côté API). */
export function zoneMaximum(width: number, height: number, ratio: Ratio): { w: number; h: number } {
  const [rl, rh] = ratioParts(ratio);
  if (width * rh >= height * rl) {
    return { w: Math.min(width, Math.round((height * rl) / rh)), h: height };
  }
  return { w: width, h: Math.min(height, Math.round((width * rh) / rl)) };
}

/** Zoom le plus fort permis : 300 %, ou moins si la zone deviendrait plus étroite que 32 px. */
export function zoomMaximum(width: number, height: number, ratio: Ratio): number {
  const min = ratio === '4:5' ? PORTRAIT_WIDTH_MIN : WIDTH_MIN;
  return Math.max(1, Math.min(ZOOM_MAX, zoneMaximum(width, height, ratio).w / min));
}

/**
 * Zone en pixels de l'original pour un zoom et une position donnés. La largeur est arrondie, la hauteur en découle
 * pour que le format reste exact à un pixel près (l'API le vérifie). La position est ramenée dans l'image.
 */
export function computeZone(
  width: number,
  height: number,
  ratio: Ratio,
  zoom: number,
  x: number,
  y: number,
): Crop {
  const max = zoneMaximum(width, height, ratio);
  const [rl, rh] = ratioParts(ratio);
  let w = Math.max(WIDTH_MIN, Math.round(max.w / Math.max(1, zoom)));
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

/** Zone centrée pour un zoom donné (« Centrer » ; au zoom 1 : le recadrage automatique). */
export function centeredZone(width: number, height: number, ratio: Ratio, zoom: number): Crop {
  const z = computeZone(width, height, ratio, zoom, 0, 0);
  return computeZone(width, height, ratio, zoom, (width - z.w) / 2, (height - z.h) / 2);
}

/**
 * Plus grande zone au format donné, centrée dans `outer` : le cadrage « mise en avant » par défaut, calculé comme l'API
 * (`Crop.centerWithin`), pour qu'aucune partie écartée du cadrage principal ne devienne publique.
 */
export function centeredWithin(outer: Crop, ratio: Ratio): Crop {
  const [rl, rh] = ratioParts(ratio);
  let w: number;
  let h: number;
  if (outer.w * rh >= outer.h * rl) {
    h = outer.h;
    w = Math.round((h * rl) / rh);
  } else {
    w = outer.w;
    h = Math.round((w * rh) / rl);
  }
  w = Math.min(w, outer.w);
  h = Math.min(h, outer.h);
  return {
    x: outer.x + Math.floor((outer.w - w) / 2),
    y: outer.y + Math.floor((outer.h - h) / 2),
    w,
    h,
  };
}

/** Zoom qui redonne la largeur d'une zone existante (1 = zone maximale). */
export function zoomDeZone(width: number, height: number, ratio: Ratio, zone: Crop): number {
  return Math.max(1, zoneMaximum(width, height, ratio).w / zone.w);
}

/**
 * Place l'image entière dans un cadre au format de la zone pour n'en montrer que la zone (aperçus et scène) : largeur
 * et décalages en pourcentages du cadre, indépendants de sa taille à l'écran.
 */
export function imagePlacement(width: number, height: number, zone: Crop): Record<string, string> {
  return {
    width: `${(width / zone.w) * 100}%`,
    height: `${(height / zone.h) * 100}%`,
    'inset-inline-start': `${(-zone.x / zone.w) * 100}%`,
    top: `${(-zone.y / zone.h) * 100}%`,
  };
}
