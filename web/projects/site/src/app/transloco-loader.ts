import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

/** Charge les dictionnaires par import dynamique : fonctionne à l'identique en SSR et dans le navigateur. */
@Injectable({ providedIn: 'root' })
export class DictionaryLoader implements TranslocoLoader {
  getTranslation(language: string): Promise<Translation> {
    return import(`../i18n/${language}.json`).then((m) => m.default);
  }
}
