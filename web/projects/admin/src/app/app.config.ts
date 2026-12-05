import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
  withXsrfConfiguration,
} from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { SessionService } from './auth/session.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // ADR-0002 : sessions + cookie XSRF-TOKEN posé par Spring Security.
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor]),
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
    ),
    // Interroge la session au démarrage (cookie XSRF-TOKEN, déjà connecté ou non) sans bloquer le démarrage : les
    // gardes de route et les envois de SessionService attendent ce même appel (T061, LCP mobile).
    provideAppInitializer(() => {
      void inject(SessionService).load();
    }),
  ],
};
