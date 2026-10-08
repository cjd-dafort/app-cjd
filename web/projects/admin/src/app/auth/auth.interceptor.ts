import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SessionService } from './session.service';

/**
 * 401 → retour à l'écran de connexion (sauf pour les appels `/api/auth/*`, où le 401 est une réponse normale, et
 * quand on y est déjà : pas de boucle). 403 → message « Accès réservé aux administrateurs ».
 */
export const authInterceptor: HttpInterceptorFn = (requete, suivant) => {
  const router = inject(Router);
  const session = inject(SessionService);
  return suivant(requete).pipe(
    catchError((erreur: unknown) => {
      if (erreur instanceof HttpErrorResponse) {
        if (erreur.status === 401 && !requete.url.startsWith('/api/auth/')) {
          session.utilisateur.set(null);
          if (!router.url.startsWith('/connexion')) {
            void router.navigateByUrl('/connexion');
          }
        } else if (erreur.status === 403) {
          session.accesRefuse.set('Accès réservé aux administrateurs');
        }
      }
      return throwError(() => erreur);
    }),
  );
};
