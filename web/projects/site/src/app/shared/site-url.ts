import { DOCUMENT } from '@angular/common';
import { inject, InjectionToken } from '@angular/core';

/**
 * Adresse publique du site (sans barre finale), pour les URL absolues : canonique, `hreflang`, Open Graph, JSON-LD.
 * Fournie côté serveur par `SITE_URL` (jamais codée en dur) ; dans le navigateur, l'origine de la page.
 */
export const SITE_URL = new InjectionToken<string>('SITE_URL', {
  providedIn: 'root',
  factory: () => inject(DOCUMENT).location?.origin ?? '',
});
