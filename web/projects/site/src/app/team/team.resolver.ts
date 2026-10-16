import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { TEAM_EMPTY, TeamDisplay } from './team.models';
import { TeamService } from './team.service';

/** Charge le bureau, les partenaires et les publics AVANT le rendu. Une API injoignable ne casse pas la page. */
export const teamResolver: ResolveFn<TeamDisplay> = (route) => {
  const language = route.paramMap.get('lang') as Language;
  return inject(TeamService)
    .read(language)
    .pipe(catchError(() => of(TEAM_EMPTY)));
};
