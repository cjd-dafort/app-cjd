import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { ABOUT_EMPTY, AboutDisplay } from './about.models';
import { AboutService } from './about.service';

/** Charge « Qui sommes-nous » AVANT le rendu. Une API injoignable ne casse pas la page. */
export const aboutResolver: ResolveFn<AboutDisplay> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(AboutService)
    .read(language)
    .pipe(catchError(() => of(ABOUT_EMPTY)));
};
