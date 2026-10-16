import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SessionService } from './session.service';

/**
 * 401 → retour à l'écran de connexion (sauf pour les appels `/api/auth/*`, où le 401 est une réponse normale, et
 * quand on y est déjà : pas de boucle). 403 → message « Accès réservé aux administrateurs ».
 */
export const authInterceptor: HttpInterceptorFn = (httpRequest, next) => {
  const router = inject(Router);
  const session = inject(SessionService);
  return next(httpRequest).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && !httpRequest.url.startsWith('/api/auth/')) {
          session.user.set(null);
          if (!router.url.startsWith('/login')) {
            void router.navigateByUrl('/login');
          }
        } else if (error.status === 403) {
          // L'API distingue un défaut de droits d'une requête périmée (CSRF) : on affiche son message en français.
          const detail = (error.error as { detail?: string } | null)?.detail;
          session.accessRefused.set(
            detail?.replace(/\.$/, '') ?? 'Accès réservé aux administrateurs',
          );
        }
      }
      return throwError(() => error);
    }),
  );
};
