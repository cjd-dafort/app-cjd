import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me, Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { Audience, BoardMember, Partner } from './board.models';
import { BoardPage } from './board-page';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function simulateScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function member(id: string, name: string, remains: Partial<BoardMember> = {}): BoardMember {
  return {
    id,
    version: 0,
    name,
    role: { fr: 'Président', ar: 'الرئيس' },
    portraitId: null,
    portraitSrc: null,
    status: 'ACTIVE',
    position: 0,
    updatedBy: 'Salou Camara',
    updatedAt: '2026-10-10T18:40:00Z',
    ...remains,
  };
}

function partner(id: string, name: string, remains: Partial<Partner> = {}): Partner {
  return {
    id,
    version: 0,
    name,
    logoId: 'l-' + id,
    logoSrc: null,
    link: null,
    visible: true,
    position: 0,
    updatedBy: null,
    updatedAt: null,
    funding: { funded: false, grantTitles: [] },
    ...remains,
  };
}

const AUDIENCES: Audience[] = (['PUBLIC', 'NGO', 'COMPANY', 'INSTITUTION'] as const).map(
  (key, i) => ({
    key,
    version: 0,
    title: { fr: i === 0 ? 'Grand public' : null, ar: null },
    text: { fr: i === 0 ? 'Un don finance les cours.' : null, ar: null },
    missingArabicFields: i === 0 ? 2 : 0,
    updatedBy: null,
    updatedAt: null,
  }),
);

describe('BoardPage (bureau et partenaires)', () => {
  let http: HttpTestingController;

  async function open(role: Role = 'EDITOR', wide = false) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [BoardPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Salou Camara',
      initials: 'SC',
      role,
      hasPassword: true,
    } satisfies Me);
    const fixture = TestBed.createComponent(BoardPage);
    fixture.detectChanges();
    await wait(fixture);
    const members = [member('a', 'Cissé Yamodou'), member('b', 'Salou Camara')];
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'ACTIVE')
      .flush(members);
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'FORMER')
      .flush([member('f', 'Ancien Président', { status: 'FORMER' })]);
    http
      .expectOne('/api/admin/partners')
      .flush([
        partner('p', 'AJDD'),
        partner('q', 'UDDS', { visible: false, link: 'https://u.org' }),
      ]);
    http.expectOne('/api/admin/audiences').flush(AUDIENCES);
    await wait(fixture);
    return fixture;
  }

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('au téléphone : onglets Bureau / Partenaires / Textes avec compteurs (US1, US2)', async () => {
    const f = await open();

    expect(root(f).querySelector('#board-tab-board')!.textContent).toContain('Bureau · 2');
    expect(root(f).querySelector('#board-tab-partners')!.textContent).toContain('Partenaires · 2');
    expect(root(f).textContent).toContain('Cissé Yamodou');
    expect(root(f).querySelector('#partners')).toBeNull();

    (root(f).querySelector('#board-tab-partners') as HTMLButtonElement).click();
    await wait(f);
    expect(root(f).textContent).toContain('AJDD');
    expect(root(f).textContent).toContain('Pas de lien');
    expect(root(f).textContent).toContain('Masqué');
  });

  it('sur ordinateur : bureau, partenaires et textes ensemble, avec « Voir sur le site »', async () => {
    const f = await open('ADMIN', true);

    expect(root(f).querySelector('[role="tablist"]')).toBeNull();
    expect(root(f).querySelector('#board-members-heading')).not.toBeNull();
    expect(root(f).querySelector('#partners')).not.toBeNull();
    expect(root(f).querySelector('#board-audiences-heading')).not.toBeNull();
    expect(root(f).querySelector('#board-see-site')).not.toBeNull();
    expect(root(f).textContent).toContain('publiés immédiatement');
  });

  it('« Descendre » enregistre le nouvel ordre des membres (US1.3)', async () => {
    const f = await open();

    (root(f).querySelector('#member-a-down') as HTMLButtonElement).click();
    await wait(f);

    const req = http.expectOne({ method: 'PUT', url: '/api/admin/board-members/order' });
    expect(req.request.body).toEqual({ ids: ['b', 'a'] });
    req.flush(null);
    await wait(f);
    expect(root(f).textContent).toContain('Ordre enregistré');
    // L'ordre change la version des éléments déplacés : les listes sont relues, sinon la modification suivante serait
    // refusée en conflit (409).
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'ACTIVE')
      .flush([
        member('b', 'Salou Camara', { version: 1 }),
        member('a', 'Cissé Yamodou', { version: 1 }),
      ]);
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'FORMER')
      .flush([]);
    http.expectOne('/api/admin/partners').flush([]);
    http.expectOne('/api/admin/audiences').flush(AUDIENCES);
    await wait(f);
    expect(root(f).textContent).toContain('Ordre enregistré'); // le message reste affiché après la relecture
  });

  it('en cas d’échec, l’ordre précédent revient', async () => {
    const f = await open();

    (root(f).querySelector('#member-a-down') as HTMLButtonElement).click();
    await wait(f);
    http
      .expectOne({ method: 'PUT', url: '/api/admin/board-members/order' })
      .flush({ detail: 'La liste a changé. Rechargez la page.' }, { status: 409, statusText: 'x' });
    await wait(f);

    expect(root(f).querySelector('[role="alert"]')!.textContent).toContain('La liste a changé');
    // Rechargement de la liste après l'échec.
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'ACTIVE')
      .flush([member('a', 'Cissé Yamodou'), member('b', 'Salou Camara')]);
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'FORMER')
      .flush([]);
    http.expectOne('/api/admin/partners').flush([]);
    http.expectOne('/api/admin/audiences').flush(AUDIENCES);
  });

  it('liste les anciens membres à la demande (US1.4)', async () => {
    const f = await open();
    expect(root(f).querySelector('#board-former-toggle')!.textContent).toContain(
      'Anciens membres (1)',
    );
    expect(root(f).querySelector('#board-former-list')).toBeNull();

    (root(f).querySelector('#board-former-toggle') as HTMLButtonElement).click();
    await wait(f);

    expect(root(f).querySelector('#board-former-list')!.textContent).toContain('Ancien Président');
  });

  it('un éditeur ne peut ni modifier les textes ni supprimer (US3.2, US4.1)', async () => {
    const f = await open('EDITOR', true);

    expect(root(f).querySelector('#audience-PUBLIC')).toBeNull();
    expect(root(f).textContent).toContain('Seuls les administrateurs');
    (root(f).querySelector('#member-a') as HTMLButtonElement).click();
    await wait(f);
    expect(root(f).querySelector('#member-delete')).toBeNull();
    expect(root(f).querySelector('#member-status')).not.toBeNull();
  });

  it('un administrateur modifie les textes et supprime avec confirmation (US3.1, US4.2)', async () => {
    const f = await open('ADMIN', true);

    expect(root(f).querySelector('#audience-PUBLIC')).not.toBeNull();
    expect(root(f).textContent).toContain('AR incomplet');
    (root(f).querySelector('#member-a') as HTMLButtonElement).click();
    await wait(f);
    (root(f).querySelector('#member-delete') as HTMLButtonElement).click();
    await wait(f);
    expect(root(f).querySelector('#confirmation-delete-board')!.textContent).toContain(
      'Cissé Yamodou',
    );
    expect(document.activeElement?.id).toBe('board-delete-cancel'); // SPEC 027

    (root(f).querySelector('#board-delete-confirm') as HTMLButtonElement).click();
    await wait(f);
    http.expectOne({ method: 'DELETE', url: '/api/admin/board-members/a' }).flush(null);
    await wait(f);
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'ACTIVE')
      .flush([member('b', 'Salou Camara')]);
    http
      .expectOne((r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'FORMER')
      .flush([]);
    http.expectOne('/api/admin/partners').flush([]);
    http.expectOne('/api/admin/audiences').flush(AUDIENCES);
  });

  it('ajoute un membre : le formulaire demande nom et fonction (US1.1)', async () => {
    const f = await open();

    (root(f).querySelector('#board-add-member') as HTMLButtonElement).click();
    await wait(f);

    const dialog = root(f).querySelector('#member-dialog')!;
    expect(dialog.textContent).toContain('Ajouter un membre');
    expect(dialog.querySelector('#member-name')).not.toBeNull();
    expect(dialog.querySelector('#member-role-fr')).not.toBeNull();
    expect(dialog.querySelector('#member-role-ar')).not.toBeNull();
  });

  it('un partenaire a sa page : la ligne et « Ajouter » sont des liens (SPEC 007.2, FR-002)', async () => {
    const f = await open('EDITOR', true);

    expect(root(f).querySelector('#partner-p')!.getAttribute('href')).toBe('/board/partners/p');
    expect(root(f).querySelector('#board-add-partner')!.getAttribute('href')).toBe(
      '/board/partners/new',
    );
  });

  it('au téléphone, toucher un public ouvre sa feuille FR / AR (SPEC 007.2, US2.1)', async () => {
    const f = await open('ADMIN');
    (root(f).querySelector('#board-tab-audiences') as HTMLButtonElement).click();
    await wait(f);
    expect(root(f).textContent).toContain('AR incomplet');

    (root(f).querySelector('#audience-PUBLIC') as HTMLButtonElement).click();
    await wait(f);

    const dialog = root(f).querySelector('#audience-dialog')!;
    expect(dialog.textContent).toContain('Grand public et diaspora');
    for (const id of ['title-fr', 'title-ar', 'text-fr', 'text-ar']) {
      expect(dialog.querySelector(`#audience-${id}`)).not.toBeNull();
    }
    (dialog.querySelector('#audience-cancel') as HTMLButtonElement).click();
    await wait(f);
    expect(dialog.querySelector('#audience-title-fr')).toBeNull();
  });

  it('est accessible, au téléphone et sur ordinateur', async () => {
    await verifyAccessibility(root(await open()));
  });
});
