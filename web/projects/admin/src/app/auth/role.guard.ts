import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from './auth.models';
import { SessionService } from './session.service';

async function utilisateurCourant(session: SessionService) {
  if (!session.chargee()) {
    await session.charger();
  }
  return session.utilisateur();
}

/** Exige une session ouverte ; sinon renvoie vers `/connexion`. */
export const connecteGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const router = inject(Router);
  return (await utilisateurCourant(session)) ? true : router.createUrlTree(['/connexion']);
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
    const utilisateur = await utilisateurCourant(session);
    if (!utilisateur) {
      return router.createUrlTree(['/connexion']);
    }
    return utilisateur.role === role || utilisateur.role === 'ADMIN' ? true : router.createUrlTree(['/']);
  };
