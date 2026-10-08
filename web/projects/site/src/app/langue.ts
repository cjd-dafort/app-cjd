import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

export type Langue = 'fr' | 'ar';
export const LANGUES: readonly Langue[] = ['fr', 'ar'];

/** Langue courante du site public : pose lang et dir sur <html> (aussi côté serveur SSR). */
@Injectable({ providedIn: 'root' })
export class LangueService {
  private readonly document = inject(DOCUMENT);
  readonly courante = signal<Langue>('fr');

  appliquer(langue: Langue): void {
    this.courante.set(langue);
    const html = this.document.documentElement;
    html.lang = langue;
    html.dir = langue === 'ar' ? 'rtl' : 'ltr';
  }
}

export function estLangue(valeur: string | undefined): valeur is Langue {
  return valeur === 'fr' || valeur === 'ar';
}
