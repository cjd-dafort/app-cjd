import { FetchBackend, HttpBackend } from '@angular/common/http';
import { ApplicationConfig, inject, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { ApiBaseBackend } from './shared/api-base';
import { SITE_URL } from './shared/site-url';

/**
 * Le rendu serveur joint l'API par son adresse interne (`API_INTERNAL_URL`, ex. `http://api:8080`), appliquée par
 * `ApiBaseBackend` sous le cache de transfert d'Angular ; sans cette variable (`ng serve`), l'adresse relative est
 * résolue par le serveur de développement et son proxy. Le site connaît aussi son adresse publique (`SITE_URL`, ex.
 * `https://exemple.org`) pour ses URL absolues. Aucune valeur secrète.
 */
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    {
      provide: HttpBackend,
      useFactory: () =>
        new ApiBaseBackend(
          inject(FetchBackend),
          (process.env['API_INTERNAL_URL'] ?? '').replace(/\/+$/, ''),
        ),
    },
    {
      provide: SITE_URL,
      useValue: (process.env['SITE_URL'] ?? 'http://localhost:4200').replace(/\/+$/, ''),
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
