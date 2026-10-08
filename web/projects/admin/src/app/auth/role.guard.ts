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
    if (utilisateur.role === role || utilisateur.role === 'ADMIN') {
      return true;
    }
    // Accès direct à une page réservée : retour à l'accueil, avec le message (l'API refuserait aussi, en 403).
    session.accesRefuse.set('Accès réservé aux administrateurs');
    return router.createUrlTree(['/']);
  };
