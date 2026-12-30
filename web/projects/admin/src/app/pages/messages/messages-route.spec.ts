import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Route, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { SessionService } from '../../auth/session.service';
import { HasUnsavedChanges, LeaveConfirm } from '../../shared/unsaved-changes';

const dirty = signal(false);

@Component({ template: '' })
class Screen implements HasUnsavedChanges {
  hasUnsavedChanges(): boolean {
    return dirty();
  }
}

const find = (list: Route[]): Route | undefined =>
  list.reduce<Route | undefined>(
    (found, route) => found ?? (route.path === 'messages' ? route : find(route.children ?? [])),
    undefined,
  );

/** La vraie route « messages », avec des écrans de remplacement. */
describe('route des messages (SPEC 034, US2-5)', () => {
  let router: Router;
  let confirm: LeaveConfirm;

  beforeEach(async () => {
    dirty.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            ...find(routes)!,
            canActivate: [],
            loadComponent: undefined,
            component: Screen,
            children: [{ path: ':id', component: Screen }],
          },
        ]),
        { provide: SessionService, useValue: { user: () => ({}) } },
      ],
    });
    await RouterTestingHarness.create('/messages/a');
    router = TestBed.inject(Router);
    confirm = TestBed.inject(LeaveConfirm);
  });

  for (const [way, url] of [
    ['retour à la liste', '/messages'],
    ['autre message', '/messages/b'],
  ]) {
    it(`note modifiée, ${way} : une seule question, et « Continuer » reste`, async () => {
      dirty.set(true);
      const ask = vi.spyOn(confirm, 'ask').mockResolvedValue(false);

      await router.navigateByUrl(url);

      expect(ask).toHaveBeenCalledTimes(1);
      expect(router.url).toBe('/messages/a');
    });

    it(`note modifiée, ${way} : « Abandonner » part sans seconde question`, async () => {
      dirty.set(true);
      const ask = vi.spyOn(confirm, 'ask').mockResolvedValue(true);

      await router.navigateByUrl(url);

      expect(ask).toHaveBeenCalledTimes(1);
      expect(router.url).toBe(url);
    });
  }
});
