import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideTransloco } from '@jsverse/transloco';
import { routes } from './app.routes';
import { DictionaryLoader } from './transloco-loader';
import { lastKnownInterceptor } from './shared/last-known.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Sans hydratation incrémentale ni rejeu d'événements : ils ajoutent au HTML des <script> en ligne, que la CSP de
    // production (script-src 'self', SPEC 012) bloque. Le site n'utilise aucun bloc @defer.
    provideClientHydration(withNoIncrementalHydration()),
    provideHttpClient(withFetch(), withInterceptors([lastKnownInterceptor])),
    provideTransloco({
      config: {
        availableLangs: ['fr', 'ar'],
        defaultLang: 'fr',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: DictionaryLoader,
    }),
  ],
};
