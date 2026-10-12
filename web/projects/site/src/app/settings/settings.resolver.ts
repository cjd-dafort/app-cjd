import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { PublicSettings, SETTINGS_EMPTY } from './settings.models';
import { SettingsService } from './settings.service';

/** Charge les paramètres publics AVANT le rendu (dons, contact, fiche, pied de page). Une API injoignable ne casse pas la page. */
export const settingsResolver: ResolveFn<PublicSettings> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(SettingsService)
    .read(language)
    .pipe(catchError(() => of(SETTINGS_EMPTY)));
};
