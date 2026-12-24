import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { MemberSummary } from '../dues/dues.models';
import { prepare } from './board.testing';
import { RegistryLink } from './registry-link';

const sheet = (id: string, name: string, changes: Partial<MemberSummary> = {}): MemberSummary => ({
  id,
  name,
  memberNumber: null,
  phone: '36000000',
  category: null,
  status: 'ACTIVE',
  anonymized: false,
  dueStatus: null,
  ...changes,
});

describe('RegistryLink (SPEC 007.1, FR-001)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<RegistryLink>;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  async function open(canChange = true) {
    fixture = prepare(RegistryLink);
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('canChange', canChange);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const element = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  async function search(text: string) {
    const field = element<HTMLInputElement>('#member-registry-search');
    field.value = text;
    field.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  it('cherche dans le navigateur, choisit une fiche, puis retire le lien', async () => {
    await open();
    element('#member-registry-choose').click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('member-registry-search');
    http
      .expectOne('/api/admin/members')
      .flush([
        sheet('r1', 'Élève Un', { memberNumber: 'CJD-0042' }),
        sheet('r2', 'Élève Deux'),
        sheet('r3', 'Élève effacé', { anonymized: true }),
      ]);
    await wait(fixture);
    expect(root().querySelectorAll('li')).toHaveLength(0);

    await search('eleve');
    expect(root().querySelectorAll('li')).toHaveLength(2);
    expect(root().textContent).toContain('2 fiches trouvées');
    await verifyAccessibility(root());
    await search('introuvable');
    expect(root().textContent).toContain('Aucune fiche ne correspond');

    await search('cjd-0042');
    element('#registry-r1').click();
    await wait(fixture);
    expect(fixture.componentInstance.member()).toEqual({
      id: 'r1',
      name: 'Élève Un',
      memberNumber: 'CJD-0042',
    });
    expect(element('#member-registry-current').textContent).toContain('Élève Un · CJD-0042');
    expect(document.activeElement?.id).toBe('member-registry-choose');

    element('#member-registry-remove').click();
    await wait(fixture);
    expect(fixture.componentInstance.member()).toBeNull();
  });

  it('Échap ferme la recherche et rend le focus au bouton', async () => {
    await open();
    element('#member-registry-choose').click();
    await wait(fixture);
    http.expectOne('/api/admin/members').flush([]);
    element('#member-registry-search').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await wait(fixture);
    expect(element('#member-registry-search')).toBeNull();
    expect(document.activeElement?.id).toBe('member-registry-choose');
  });

  it('dit quand le registre ne peut pas être lu', async () => {
    await open();
    element('#member-registry-choose').click();
    await wait(fixture);
    http.expectOne('/api/admin/members').flush({}, { status: 500, statusText: 'x' });
    await wait(fixture);
    expect(element('[role="alert"]').textContent!.trim()).not.toBe('');
  });

  it('un éditeur n’a ni recherche ni appel au registre (FR-006)', async () => {
    await open(false);
    expect(root().querySelector('button')).toBeNull();
    expect(root().textContent).toContain('Seul un administrateur');
  });
});
