import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Language } from '../language';
import { NewsCard, NewsPage } from './news.models';
import { NewsService } from './news.service';

/** Les 3 dernières actualités, AVANT le rendu. Une API injoignable ne casse pas la page : la section est masquée. */
export const newsResolver: ResolveFn<NewsCard[]> = (route) =>
  inject(NewsService)
    .latest(route.paramMap.get('lang') as Language)
    .pipe(catchError(() => of([])));

/** La page d'une actualité ; `null` si elle n'existe pas ou n'est plus en ligne (la page répond alors 404). */
export const newsPageResolver: ResolveFn<NewsPage | null> = (route) =>
  inject(NewsService)
    .page(route.paramMap.get('slug') ?? '', route.paramMap.get('lang') as Language)
    .pipe(catchError(() => of(null)));
