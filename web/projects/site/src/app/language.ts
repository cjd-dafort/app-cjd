import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

export type Language = 'fr' | 'ar';
export const LANGUAGES: readonly Language[] = ['fr', 'ar'];

/** Langue courante du site public : pose lang et dir sur <html> (aussi côté serveur SSR). */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  readonly current = signal<Language>('fr');

  apply(language: Language): void {
    this.current.set(language);
    const html = this.document.documentElement;
    html.lang = language;
    html.dir = language === 'ar' ? 'rtl' : 'ltr';
  }
}

export function isLanguage(value: string | undefined): value is Language {
  return value === 'fr' || value === 'ar';
}

/** L'autre langue du site : sert au sélecteur de langue et aux balises `hreflang`. */
export function otherLanguage(language: Language): Language {
  return language === 'fr' ? 'ar' : 'fr';
}
