import { RenderMode, ServerRoute } from '@angular/ssr';

/** ADR-0005 : rendu serveur à la demande (contenu toujours à jour après publication). */
export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Server }];
