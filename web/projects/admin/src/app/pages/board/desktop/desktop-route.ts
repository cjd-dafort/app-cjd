import { ActivatedRouteSnapshot, CanActivateFn, Router, UrlTree } from '@angular/router';
import { inject } from '@angular/core';

/** Sur ordinateur, les pages du téléphone sont des fiches ou des onglets de `/board` (SPEC 033). */
export function onBoardWhenWide(
  params: (route: ActivatedRouteSnapshot) => Record<string, string>,
): CanActivateFn {
  return (route): boolean | UrlTree =>
    typeof matchMedia === 'function' && matchMedia('(min-width: 64rem)').matches
      ? inject(Router).createUrlTree(['/board'], { queryParams: params(route) })
      : true;
}
