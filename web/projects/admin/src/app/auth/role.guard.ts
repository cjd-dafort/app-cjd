import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from './auth.models';
import { SessionService } from './session.service';

async function userCurrent(session: SessionService) {
  if (!session.loaded()) {
    await session.load();
  }
  return session.user();
}

/** Exige une session ouverte ; sinon renvoie vers `/connexion`. */
export const connectedGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const router = inject(Router);
  return (await userCurrent(session)) ? true : router.createUrlTree(['/login']);
};

/**
 * Exige un rôle. Ergonomie seulement : l'API vérifie toujours le rôle elle-même (R-15). Un administrateur a tous
 * les droits d'un éditeur.
 */
export const roleGuard =
  (role: Role): CanActivateFn =>
  async () => {
    const session = inject(SessionService);
    const router = inject(Router);
    const user = await userCurrent(session);
    if (!user) {
      return router.createUrlTree(['/login']);
    }
    if (user.role === role || user.role === 'ADMIN') {
      return true;
    }
    // Accès direct à une page réservée : retour à l'accueil, avec le message (l'API refuserait aussi, en 403).
    session.accessRefused.set('Accès réservé aux administrateurs');
    return router.createUrlTree(['/']);
  };
