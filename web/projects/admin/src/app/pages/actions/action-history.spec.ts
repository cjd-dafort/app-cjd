import { UndoToast } from '../../shared/undo-toast';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { ActionHistory } from './action-history';
import { ActionAdmin, Revision, RevisionPage } from './actions.models';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function revision(over: Partial<Revision>): Revision {
  return {
    id: 'r',
    kind: 'SAVED',
    role: 'PAST',
    restorable: true,
    firstPublication: false,
    initial: false,
    restoredFromDate: null,
    createdAt: '2026-10-10T21:15:00Z',
    createdBy: 'Salou Camara',
    changes: [],
    content: { title: 'Orientation', titleAr: null, hasPhoto: true, results: 0 },
    ...over,
  };
}

const ACTION = {
  id: 'a1',
  version: 4,
  status: 'PUBLISHED_MODIFIED',
  working: { title: { fr: 'Journée d’orientation « Après mon bac »', ar: null } },
} as ActionAdmin;

const PAGE: RevisionPage = {
  hasMore: false,
  items: [
    revision({
      id: 'r4',
      role: 'WORKING',
      restorable: false,
      createdAt: '2026-12-22T09:40:00Z',
      createdBy: 'Fatoumata N’Diaye',
      changes: [{ field: 'title', language: 'ar', kind: 'ADDED', count: null }],
    }),
    revision({
      id: 'r3',
      kind: 'PUBLISHED',
      role: 'ONLINE',
      restorable: false,
      createdAt: '2026-10-12T18:02:00Z',
      createdBy: 'Fatoumata N’Diaye',
      changes: [
        { field: 'photo', language: null, kind: 'MODIFIED', count: null },
        { field: 'results', language: null, kind: 'ADDED', count: 2 },
      ],
    }),
    revision({ id: 'r2', kind: 'PUBLISHED', firstPublication: true }),
    revision({ id: 'r1', kind: 'CREATED', createdAt: '2026-10-09T14:30:00Z' }),
  ],
};

describe('ActionHistory (historique d’une action, SPEC 006.2)', () => {
  let http: HttpTestingController;

  async function open(page: RevisionPage = PAGE) {
    await TestBed.configureTestingModule({
      imports: [ActionHistory],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ActionHistory);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/actions/a1').flush(ACTION);
    http.expectOne('/api/admin/actions/a1/revisions').flush(page);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const rows = (f: ComponentFixture<unknown>) =>
    Array.from(root(f).querySelectorAll<HTMLElement>('#history-list > li'));

  afterEach(() => http.verify());

  it('liste les versions de la plus récente à la plus ancienne, avec rôle, résumé et auteur (US1.1)', async () => {
    const f = await open();
    const lines = rows(f).map((r) => r.textContent?.replace(/\s+/g, ' ').trim());
    expect(lines[0]).toContain('Version de travail');
    expect(lines[0]).toContain('Non publiée');
    expect(lines[0]).toContain('Texte arabe du titre ajouté');
    expect(lines[0]).toContain('Fatoumata N’Diaye');
    expect(lines[1]).toContain('En ligne');
    expect(lines[1]).toContain('Photo remplacée · 2 chiffres ajoutés');
    expect(lines[2]).toContain('Première publication');
    expect(lines[3]).toContain('Création de l’action');
  });

  it('« Restaurer » seulement sur les versions passées (US1.2)', async () => {
    const f = await open();
    const buttons = rows(f).map((r) => r.querySelector('button') !== null);
    expect(buttons).toEqual([false, false, true, true]);
  });

  it('restaurer appelle l’API avec la version de l’action, puis revient à l’éditeur (US1.3)', async () => {
    const f = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    root(f).querySelector<HTMLButtonElement>('#button-restore-r2')!.click();
    await wait(f);
    const request = http.expectOne('/api/admin/actions/a1/revisions/r2/restore');
    expect(request.request.body).toEqual({ version: 4 });
    request.flush({ action: ACTION, unchanged: false, warnings: [] });
    await wait(f);
    expect(navigate).toHaveBeenCalledWith(
      ['/actions', 'a1', 'edit'],
      expect.objectContaining({ state: expect.objectContaining({ restored: true }) }),
    );
  });

  it('une version déjà en travail : message, sans quitter l’écran', async () => {
    const f = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    root(f).querySelector<HTMLButtonElement>('#button-restore-r1')!.click();
    await wait(f);
    http
      .expectOne('/api/admin/actions/a1/revisions/r1/restore')
      .flush({ action: ACTION, unchanged: true, warnings: [] });
    await wait(f);
    expect(root(f).textContent).toContain('Cette version est déjà la version de travail.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('conflit de version : le message de l’API s’affiche', async () => {
    const f = await open();
    root(f).querySelector<HTMLButtonElement>('#button-restore-r1')!.click();
    await wait(f);
    http
      .expectOne('/api/admin/actions/a1/revisions/r1/restore')
      .flush(
        { title: 'Conflit', detail: 'Modifiée par Salou Camara à 10:02.' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(f);
    expect(root(f).querySelector('[role="alert"]')?.textContent).toContain('Salou Camara');
  });

  it('charge les versions plus anciennes avec le curseur (FR-004)', async () => {
    const f = await open({ ...PAGE, hasMore: true });
    root(f).querySelector<HTMLButtonElement>('#button-more-history')!.click();
    await wait(f);
    http
      .expectOne(
        (r) => r.url === '/api/admin/actions/a1/revisions' && r.params.get('before') === 'r1',
      )
      .flush({ items: [revision({ id: 'r0' })], hasMore: false });
    await wait(f);
    expect(rows(f)).toHaveLength(5);
    expect(root(f).querySelector('#button-more-history')).toBeNull();
  });

  describe('position au clavier après « Voir les versions précédentes » (SPEC 027, FR-009)', () => {
    async function more(
      f: ComponentFixture<unknown>,
      answer: RevisionPage | { status: number; statusText: string },
    ) {
      const button = root(f).querySelector<HTMLButtonElement>('#button-more-history')!;
      button.focus();
      button.click();
      await wait(f);
      const request = http.expectOne(
        (r) => r.url === '/api/admin/actions/a1/revisions' && r.params.has('before'),
      );
      if ('items' in answer) {
        request.flush(answer);
      } else {
        request.flush({}, answer);
      }
      await wait(f);
    }
    const added = [revision({ id: 'r0' }), revision({ id: 'r00' })];

    for (const hasMore of [true, false]) {
      it(`première version ajoutée, ${hasMore ? 'avec' : 'sans'} suite à charger`, async () => {
        const f = await open({ ...PAGE, hasMore: true });
        await more(f, { items: added, hasMore });
        expect(document.activeElement).toBe(rows(f)[4]);
      });
    }

    it('aucune version ajoutée : dernière version de la liste', async () => {
      const f = await open({ ...PAGE, hasMore: true });
      await more(f, { items: [], hasMore: false });
      expect(document.activeElement).toBe(rows(f)[3]);
    });

    it('aucune version ajoutée mais une suite annoncée : la position reste sur le bouton', async () => {
      const f = await open({ ...PAGE, hasMore: true });
      await more(f, { items: [], hasMore: true });
      expect(document.activeElement?.id).toBe('button-more-history');
    });

    it('la personne est allée ailleurs pendant le chargement : sa position ne bouge pas', async () => {
      const f = await open({ ...PAGE, hasMore: true });
      root(f).querySelector<HTMLButtonElement>('#button-more-history')!.click();
      await wait(f);
      const elsewhere = root(f).querySelector<HTMLButtonElement>('#button-restore-r2')!;
      elsewhere.focus();
      http
        .expectOne((r) => r.url === '/api/admin/actions/a1/revisions' && r.params.has('before'))
        .flush({ items: added, hasMore: false });
      await wait(f);
      expect(document.activeElement).toBe(elsewhere);
    });

    it('échec : la position reste sur le bouton, pour réessayer', async () => {
      const f = await open({ ...PAGE, hasMore: true });
      await more(f, { status: 500, statusText: 'Server Error' });
      expect(document.activeElement?.id).toBe('button-more-history');
      const alert = () => root(f).querySelector('[role="alert"]')?.textContent?.trim();
      expect(alert()).not.toBe('');
      await more(f, { items: added, hasMore: false });
      expect(alert()).toBe('');
    });
  });

  it('« Restaurer » est annoncé avec une phrase correcte (SPEC 027, FR-010)', async () => {
    const day = 86_400_000;
    const f = await open({
      hasMore: false,
      items: [
        revision({ id: 'r3', createdAt: new Date().toISOString() }),
        revision({ id: 'r2', createdAt: new Date(Date.now() - day).toISOString() }),
        revision({ id: 'r1' }),
      ],
    });
    const names = rows(f).map((r) => r.querySelector('button')!.getAttribute('aria-label'));
    expect(names[0]).toMatch(/^Restaurer la version d’aujourd’hui à \d{2}:\d{2}$/);
    expect(names[1]).toMatch(/^Restaurer la version d’hier à \d{2}:\d{2}$/);
    expect(names[2]).toBe('Restaurer la version du 10 oct. 2026 à 21:15');
  });

  it('un auteur inconnu s’affiche « Auteur inconnu »', async () => {
    const f = await open({ hasMore: false, items: [revision({ id: 'r1', createdBy: null })] });
    expect(rows(f)[0].textContent).toContain('Auteur inconnu');
  });

  it('accessible (axe)', async () => {
    const f = await open();
    await verifyAccessibility(root(f));
  });

  it('action supprimée entre-temps : « Cette action n’existe plus. » et retour à la liste', async () => {
    await TestBed.configureTestingModule({
      imports: [ActionHistory],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ActionHistory);
    fixture.componentRef.setInput('id', 'a1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/actions/a1').flush({}, { status: 404, statusText: 'Not Found' });
    http
      .expectOne('/api/admin/actions/a1/revisions')
      .flush({}, { status: 404, statusText: 'Not Found' });
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/actions'], {
      state: { notice: 'Cette action n’existe plus.' },
    });
  });
});

describe('ActionHistory sur ordinateur (planche BO-PC-Action-Historique, SPEC 032)', () => {
  it('détail à droite, confirmation avant de restaurer, puis « Annuler »', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [ActionHistory],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const f = TestBed.createComponent(ActionHistory);
    f.componentRef.setInput('id', 'a1');
    f.detectChanges();
    await wait(f);
    http.expectOne('/api/admin/actions/a1').flush(ACTION);
    http.expectOne('/api/admin/actions/a1/revisions').flush(PAGE);
    await wait(f);
    const root = f.nativeElement as HTMLElement;
    const click = async (selector: string) => {
      root.querySelector<HTMLButtonElement>(selector)!.click();
      await wait(f);
    };

    expect(root.querySelector('#history-detail')!.textContent).toContain('Titre en arabe');
    await click('#revision-r1');
    await click('#button-restore');
    expect(root.querySelector('[role="alert"] strong')!.textContent).toContain(
      'Restaurer la version du',
    );
    await verifyAccessibility(root);
    await click('#button-restore-confirm');
    http
      .expectOne('/api/admin/actions/a1/revisions/r1/restore')
      .flush({ action: ACTION, unchanged: false, warnings: [] });
    await wait(f);
    http.expectOne('/api/admin/actions/a1').flush(ACTION);
    http.expectOne('/api/admin/actions/a1/revisions').flush(PAGE);
    await wait(f);

    expect(TestBed.inject(UndoToast).message()).toBe(
      'Version restaurée dans la version de travail',
    );
    expect(TestBed.inject(UndoToast).undoable()).toBe(true);

    // « Annuler » réenregistre la version de travail d'avant, même pour une action publiée sans modification.
    TestBed.inject(UndoToast).runUndo();
    await wait(f);
    const undo = http.expectOne({ method: 'PUT', url: '/api/admin/actions/a1' });
    expect(undo.request.body).toEqual({ ...ACTION.working, version: ACTION.version });
    undo.flush(ACTION);
    await wait(f);
    http.expectOne('/api/admin/actions/a1').flush(ACTION);
    http.expectOne('/api/admin/actions/a1/revisions').flush(PAGE);
    await wait(f);
    http.verify();
    vi.unstubAllGlobals();
  });
});
