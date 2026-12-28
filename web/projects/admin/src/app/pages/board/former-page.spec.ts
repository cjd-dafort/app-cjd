import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { BoardMember } from './board.models';
import { boardMember, prepare } from './board.testing';
import { FormerPage } from './former-page';

const STATUS = '/api/admin/board-members/b1/status';

describe('FormerPage (SPEC 007.1, FR-004)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<FormerPage>;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  const list = () =>
    http.expectOne(
      (r) => r.url === '/api/admin/board-members' && r.params.get('status') === 'FORMER',
    );

  async function open(members: BoardMember[], wide = false) {
    fixture = prepare(FormerPage, { role: 'EDITOR', wide });
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    list().flush(members);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const element = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  it('réactive un membre : il quitte la liste, le focus revient au titre (US1.3)', async () => {
    await open([boardMember({ status: 'FORMER' })]);
    expect(element('#former-b1').getAttribute('href')).toBe('/board/members/b1');
    expect(element('#former-save')).toBeNull();

    element('#reactivate-b1').click();
    await wait(fixture);
    const request = http.expectOne({ method: 'PUT', url: STATUS });
    expect(request.request.body).toEqual({ status: 'ACTIVE', version: 4 });
    request.flush(boardMember());
    await wait(fixture);

    expect(element('#former-message').textContent).toContain('de nouveau actif');
    expect(element('#former-empty')).not.toBeNull();
    expect(document.activeElement?.id).toBe('former-heading');
  });

  it('montre les années au bureau après la fonction (SPEC 033, US4.4)', async () => {
    await open([boardMember({ status: 'FORMER', termYears: '2023-2025' })]);

    expect(element('#former-b1').textContent).toContain('Fonction d’essai · 2023-2025');
  });

  it('modifié ailleurs : la liste est relue et l’erreur reste affichée', async () => {
    await open([boardMember({ status: 'FORMER' })]);
    element('#reactivate-b1').click();
    await wait(fixture);
    http
      .expectOne({ method: 'PUT', url: STATUS })
      .flush({ updatedAt: '2026-12-24T10:00:00Z' }, { status: 409, statusText: 'x' });
    await wait(fixture);
    list().flush([boardMember({ status: 'FORMER', version: 5 })]);
    await wait(fixture);

    expect(element('[role="alert"]').textContent).toContain('réessayez');
    expect(element('#reactivate-b1')).not.toBeNull();
  });

  it('est accessible, au téléphone et sur ordinateur, avec ou sans membre', async () => {
    await open([boardMember({ status: 'FORMER' })]);
    await verifyAccessibility(root());
    TestBed.resetTestingModule();
    await open([], true);
    expect(root().textContent).toContain('Aucun ancien membre.');
    await verifyAccessibility(root());
  });
});
