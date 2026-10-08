import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

/** Charge les dictionnaires par import dynamique : fonctionne à l'identique en SSR et dans le navigateur. */
@Injectable({ providedIn: 'root' })
export class DictionnaireLoader implements TranslocoLoader {
  getTranslation(langue: string): Promise<Translation> {
    return import(`../i18n/${langue}.json`).then((m) => m.default);
  }
}
