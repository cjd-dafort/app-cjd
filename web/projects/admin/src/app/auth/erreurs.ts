import { HttpErrorResponse } from '@angular/common/http';
import { Probleme } from './auth.models';

/** Message en français pour une erreur d'API, sans jamais afficher de détail technique. */
export function messageErreur(erreur: unknown): string {
  if (erreur instanceof HttpErrorResponse) {
    const probleme = erreur.error as Probleme | null;
    if (erreur.status === 429) {
      return 'Trop de tentatives. Réessayez dans quelques minutes.';
    }
    if (erreur.status === 401) {
      return probleme?.detail ?? 'E-mail ou mot de passe incorrect';
    }
    if (erreur.status === 403) {
      return probleme?.detail?.replace(/\.$/, '') ?? 'Accès réservé aux administrateurs';
    }
    if (erreur.status === 404 || erreur.status === 409) {
      return probleme?.detail ?? 'Cette action est impossible.';
    }
    if (erreur.status === 410) {
      return probleme?.detail ?? 'Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien.';
    }
    if (erreur.status === 400) {
      return probleme?.erreurs?.[0]?.message ?? 'Les informations saisies sont invalides.';
    }
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
