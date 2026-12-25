import { ApplicationRef, createComponent } from '@angular/core';

/** Marque d'une visite précédente : les polices sont déjà dans le cache du navigateur. */
export const FONTS_KEY = 'cjd.fonts';

/**
 * Polices de la maquette (Bricolage Grotesque, Readex Pro), hors du chargement initial : demandées avec la page, elles
 * portaient le premier affichage au-delà de 2,5 s en 4G lente (constitution, budget LCP). Première visite : après
 * l'affichage de l'écran, en police de l'appareil jusque-là. Visites suivantes : tout de suite, depuis le cache.
 */
export async function loadFonts(app: ApplicationRef): Promise<void> {
  if (!visited()) {
    await app.whenStable();
  }
  const { Fonts } = await import('./fonts');
  createComponent(Fonts, { environmentInjector: app.injector });
  await document.fonts?.load('400 1em "Readex Pro"');
  remember();
}

function visited(): boolean {
  try {
    return localStorage.getItem(FONTS_KEY) !== null;
  } catch {
    return false; // stockage refusé par le navigateur : comme une première visite
  }
}

function remember(): void {
  try {
    localStorage.setItem(FONTS_KEY, '1');
  } catch {
    // Rien à retenir : la prochaine visite attendra de nouveau l'affichage.
  }
}
