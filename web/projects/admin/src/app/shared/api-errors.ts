import { HttpErrorResponse } from '@angular/common/http';
import { Problem } from '../auth/auth.models';

/** Conflit de version (409) : une autre personne a modifié le contenu depuis le chargement de l'écran. */
export interface Conflict {
  detail: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

/** Corps `problem+json` d'une erreur d'API, ou `null`. */
export function problemOf(error: unknown): (Problem & Record<string, unknown>) | null {
  return error instanceof HttpErrorResponse && error.error && typeof error.error === 'object'
    ? (error.error as Problem & Record<string, unknown>)
    : null;
}

/**
 * Détail d'un conflit de version (409 portant `updatedAt`), sinon `null` (autre 409, autre erreur). `fallback` sert si
 * l'API n'a pas donné de détail.
 */
export function conflictOf(
  error: unknown,
  fallback = 'Une autre personne a modifié ce contenu. Rechargez la page.',
): Conflict | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
    return null;
  }
  const problem = problemOf(error);
  if (!problem || !('updatedAt' in problem)) {
    return null;
  }
  return {
    detail: problem.detail ?? fallback,
    updatedBy: (problem['updatedBy'] as string | undefined) ?? null,
    updatedAt: (problem['updatedAt'] as string | undefined) ?? null,
  };
}

/** Erreurs de validation (422) par champ (`title.fr`, `examResults[2].admitted`…). */
export function errorsFields(error: unknown): Record<string, string> {
  if (!(error instanceof HttpErrorResponse) || error.status !== 422) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const e of problemOf(error)?.errors ?? []) {
    result[e.field] ??= e.message;
  }
  return result;
}

const HOUR = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Nouakchott',
});

/** « Ce membre a été modifié par Salou Camara à 18:40. » (FR-009 de la SPEC 007). */
export function conflictMessage(conflict: Conflict, noun: string): string {
  const who = conflict.updatedBy ? ` par ${conflict.updatedBy}` : '';
  const when = conflict.updatedAt ? ` à ${HOUR.format(new Date(conflict.updatedAt))}` : '';
  return `${noun} a été modifié${who}${when}.`;
}
