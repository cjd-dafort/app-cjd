import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { SITE_URL } from './shared/site-url';
import { URL_API } from './settings/settings.service';

/**
 * Le rendu serveur joint l'API par son adresse interne (`API_INTERNAL_URL`, ex. `http://api:8080`) et connaît l'adresse
 * publique du site (`SITE_URL`, ex. `https://exemple.org`) pour ses URL absolues. Aucune valeur secrète.
 */
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: URL_API, useValue: process.env['API_INTERNAL_URL'] ?? 'http://localhost:8080' },
    {
      provide: SITE_URL,
      useValue: (process.env['SITE_URL'] ?? 'http://localhost:4200').replace(/\/+$/, ''),
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
