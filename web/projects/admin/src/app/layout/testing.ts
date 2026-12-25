import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, EnvironmentProviders, Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Me, Role } from '../auth/auth.models';

@Component({ template: '<p>page</p>' })
export class EmptyPage {}

/** Personne connectée pour les tests de la coque. */
export function member(role: Role = 'ADMIN'): Me {
  return { id: 'u1', name: 'Salou Camara', initials: 'SC', role, hasPassword: true };
}

/** Routes minimales des écrans livrés, pour que `routerLink` et `routerLinkActive` fonctionnent. */
export function shellProviders(): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter([
      { path: '', component: EmptyPage },
      { path: 'more', component: EmptyPage },
      { path: 'home-page', component: EmptyPage },
      { path: 'settings', component: EmptyPage },
      { path: 'settings/users', component: EmptyPage },
      // SPEC 026 : pages de plusieurs menus principaux (accordéon, panneau flottant).
      { path: 'actions', component: EmptyPage },
      { path: 'messages', component: EmptyPage },
      { path: 'cash', component: EmptyPage },
      { path: 'cash/:id', component: EmptyPage },
      { path: 'members', component: EmptyPage },
      { path: 'members/:id', component: EmptyPage },
      { path: 'activity', component: EmptyPage },
      { path: 'password', component: EmptyPage },
      { path: 'account', component: EmptyPage },
      { path: 'login', component: EmptyPage },
    ]),
    provideHttpClient(),
    provideHttpClientTesting(),
  ];
}
