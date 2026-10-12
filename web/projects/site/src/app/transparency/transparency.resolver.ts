import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { TransparencyService } from './transparency.service';

/** Un bilan est-il publié ? Sans réponse, la section est absente (jamais de lien vers une section manquante). */
export const transparencyResolver: ResolveFn<boolean> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(TransparencyService)
    .published(language)
    .pipe(catchError(() => of(false)));
};
