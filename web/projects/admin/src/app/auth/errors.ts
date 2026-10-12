import { HttpErrorResponse } from '@angular/common/http';
import { Problem } from './auth.models';

/** Message en français pour une erreur d'API, sans jamais afficher de détail technique. */
export function messageError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const problem = error.error as Problem | null;
    if (error.status === 429) {
      return 'Trop de tentatives. Réessayez dans quelques minutes.';
    }
    if (error.status === 401) {
      return problem?.detail ?? 'E-mail ou mot de passe incorrect';
    }
    if (error.status === 403) {
      return problem?.detail?.replace(/\.$/, '') ?? 'Accès réservé aux administrateurs';
    }
    if (error.status === 404 || error.status === 409) {
      return problem?.detail ?? 'Cette action est impossible.';
    }
    if (error.status === 410) {
      return problem?.detail ?? 'Ce lien a déjà été utilisé ou a expiré. Demandez un nouveau lien.';
    }
    if (error.status === 400 || error.status === 422) {
      return problem?.errors?.[0]?.message ?? 'Les informations saisies sont invalides.';
    }
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
