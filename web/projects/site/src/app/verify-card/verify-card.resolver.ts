import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { of } from 'rxjs';
import { VerifyOutcome } from './verify-card.models';
import { VerifyCardService } from './verify-card.service';

/** Vérifie le code de l'adresse avant le rendu : le HTML serveur porte déjà le résultat. Sans code : formulaire seul. */
export const verifyCardResolver: ResolveFn<VerifyOutcome | null> = (route) => {
  const code = route.paramMap.get('code');
  return code ? inject(VerifyCardService).verify(code) : of(null);
};
