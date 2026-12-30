import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Route, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { SessionService } from '../../auth/session.service';
import { LeaveConfirm } from '../../shared/unsaved-changes';
import { wait } from '../cash/cash.testing';
import { NewsEditor } from './news-editor';

const find = (list: Route[]): Route | undefined =>
  list.reduce<Route | undefined>(
    (found, route) => found ?? (route.path === 'news' ? route : find(route.children ?? [])),
    undefined,
  );

/** La vraie route de l'éditeur d'actualité, avec sa garde, et « Fermer » (SPEC 010.2, US3). */
describe('route de l’éditeur d’actualité', () => {
  let harness: RouterTestingHarness;
  let router: Router;
  let confirm: LeaveConfirm;

  beforeEach(async () => {
    const news = find(routes)!;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'news',
            children: [{ ...news.children![0], loadComponent: undefined, component: NewsEditor }],
          },
          { path: 'news', pathMatch: 'full', children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessionService, useValue: { user: () => ({}) } },
      ],
    });
    harness = await RouterTestingHarness.create('/news/new');
    router = TestBed.inject(Router);
    confirm = TestBed.inject(LeaveConfirm);
    await wait(harness.fixture);
    TestBed.inject(HttpTestingController).verify();
  });

  const root = () => harness.routeNativeElement!;
  const close = () =>
    root().querySelector<HTMLAnchorElement>('a[aria-label="Retour aux actualités"]')!.click();

  async function type(value: string) {
    const field = root().querySelector<HTMLTextAreaElement>('#news-title-fr')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await wait(harness.fixture);
  }

  it('saisie non enregistrée : « Fermer » pose la question, « Continuer » reste (US3-1)', async () => {
    const ask = vi.spyOn(confirm, 'ask').mockResolvedValue(false);
    await type('Titre en cours');

    close();
    await wait(harness.fixture);

    expect(ask).toHaveBeenCalledTimes(1);
    expect(router.url).toBe('/news/new');
    expect(root().querySelector<HTMLTextAreaElement>('#news-title-fr')!.value).toBe(
      'Titre en cours',
    );
  });

  it('saisie non enregistrée : « Abandonner » ferme (US3-1)', async () => {
    vi.spyOn(confirm, 'ask').mockResolvedValue(true);
    await type('Titre en cours');

    close();
    await wait(harness.fixture);

    expect(router.url).toBe('/news');
  });

  it('aucun changement : rien n’arrête (US3-2)', async () => {
    const ask = vi.spyOn(confirm, 'ask');

    close();
    await wait(harness.fixture);

    expect(ask).not.toHaveBeenCalled();
    expect(router.url).toBe('/news');
  });

  it('création : passer à l’adresse de l’actualité créée ne demande rien', async () => {
    const http = TestBed.inject(HttpTestingController);
    const ask = vi.spyOn(confirm, 'ask').mockResolvedValue(false);
    await type('Rentrée');
    root().querySelector<HTMLButtonElement>('#button-publish')!.click();
    await wait(harness.fixture);
    // Réponse qui diffère encore de l'écran, comme avant une programmation ou une publication (statut pas encore suivi).
    const text = { fr: null, ar: null };
    http.expectOne({ method: 'POST', url: '/api/admin/news' }).flush({
      id: 'n9',
      version: 0,
      status: 'DRAFT',
      hasDraft: false,
      working: {
        coverId: null,
        displayDate: '2030-01-15',
        title: { fr: 'Rentrée', ar: null },
        summary: text,
        body: text,
      },
      scheduledFor: null,
    });
    await wait(harness.fixture);

    expect(ask).not.toHaveBeenCalled();
    expect(router.url).toBe('/news/n9');
  });
});
