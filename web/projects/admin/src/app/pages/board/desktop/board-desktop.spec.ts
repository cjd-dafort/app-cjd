import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Role } from '../../../auth/auth.models';
import { UndoToast } from '../../../shared/undo-toast';
import { verifyAccessibility } from '../../../testing/axe';
import { Audience, BoardMember, Partner } from '../board.models';
import { boardMember, prepare } from '../board.testing';
import { BoardDesktop, placed } from './board-desktop';

const MEMBERS = [
  boardMember({ id: 'a', name: 'Aminata Essai', role: { fr: 'Présidente', ar: null } }),
  boardMember({ id: 'b', name: 'Bakary Essai', role: { fr: 'Trésorier', ar: null } }),
];
const FORMER = [
  boardMember({ id: 'f', name: 'Fatou Essai', status: 'FORMER', termYears: '2023-2025' }),
];
const PARTNERS: Partner[] = [
  {
    id: 'p',
    version: 2,
    name: 'Partenaire d’essai',
    logoId: 'logo',
    logoSrc: null,
    link: null,
    visible: true,
    position: 0,
    updatedBy: null,
    updatedAt: null,
    funding: { funded: true, grantTitles: ['Essai'] },
  },
];
const AUDIENCES: Audience[] = (['PUBLIC', 'NGO', 'COMPANY', 'INSTITUTION'] as const).map((key) => ({
  key,
  version: 0,
  title: { fr: 'Titre', ar: null },
  text: { fr: 'Texte', ar: null },
  missingArabicFields: 2,
  updatedBy: null,
  updatedAt: null,
}));

describe('BoardDesktop (bureau et partenaires sur ordinateur, SPEC 033)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<BoardDesktop>;

  const root = () => fixture.nativeElement as HTMLElement;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root().querySelector<T>(selector);

  async function settle() {
    for (let i = 0; i < 4; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();
      await fixture.whenStable();
    }
  }

  async function click(selector: string) {
    find(selector)!.click();
    await settle();
  }

  async function type(selector: string, value: string) {
    const field = find<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
    await settle();
  }

  function flushLists(members: BoardMember[] = MEMBERS) {
    http.expectOne('/api/admin/board-members?status=ACTIVE').flush(members);
    http.expectOne('/api/admin/board-members?status=FORMER').flush(FORMER);
    http.expectOne('/api/admin/partners').flush(PARTNERS);
    http.expectOne('/api/admin/audiences').flush(AUDIENCES);
  }

  async function open(role: Role = 'ADMIN') {
    fixture = prepare(BoardDesktop, { role, wide: true });
    http = TestBed.inject(HttpTestingController);
    await settle();
    flushLists();
    await settle();
  }

  afterEach(() => vi.unstubAllGlobals());

  it('présente les rubriques et le bureau actuel avec ses compteurs (US1)', async () => {
    await open();

    expect(find('h1')!.textContent).toContain('Bureau et partenaires');
    expect(root().querySelectorAll('[role="tablist"] [role="tab"]').length).toBeGreaterThan(2);
    expect(root().textContent).toContain('Aminata Essai');
    expect(root().textContent).toContain('Trésorier');
    expect(root().textContent).not.toContain('Fatou Essai');
    await verifyAccessibility(root());
  });

  it('les anciens montrent leurs années au bureau (US4)', async () => {
    await open();

    const tab = [...root().querySelectorAll<HTMLElement>('[role="tab"]')].find((t) =>
      t.textContent!.includes('Anciens'),
    )!;
    tab.click();
    await settle();

    expect(root().textContent).toContain('Fatou Essai');
    expect(root().textContent).toContain('2023-2025');
  });

  it('un éditeur lit les textes sans pouvoir les modifier (US6)', async () => {
    await open('EDITOR');
    await click('#rubric-audiences');

    expect(root().textContent).toContain('Texte en arabe');
    expect(find('#board-add-member')).toBeNull();
    expect(find('#move-PUBLIC')).toBeNull();
  });

  it('les partenaires ont leur bouton d’ajout et leur visibilité (US3)', async () => {
    await open();
    await click('#rubric-partners');

    expect(find('#board-add-partner')).not.toBeNull();
    expect(root().textContent).toContain('Pas de lien');
    expect(root().textContent).toContain('Visible');
  });

  it('les flèches de la poignée changent l’ordre, avec « Annuler » (US1)', async () => {
    await open();

    find('#move-a')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await settle();

    const request = http.expectOne('/api/admin/board-members/order');
    expect(request.request.body).toEqual({ ids: ['b', 'a'] });
    request.flush(null);
    await settle();
    flushLists([MEMBERS[1], MEMBERS[0]]);
    await settle();
    expect(TestBed.inject(UndoToast).message()).toBe('Ordre mis à jour sur le site');
  });

  it('« Ajouter un membre » n’exige que le nom (US2)', async () => {
    await open('EDITOR');
    await click('#board-add-member');

    expect(find('#sheet-save')!.getAttribute('aria-disabled')).toBe('true');
    await type('#sheet-name', 'Nouvelle Personne');
    await click('#sheet-save');

    const request = http.expectOne({ method: 'POST', url: '/api/admin/board-members' });
    expect(request.request.body).toEqual({
      name: 'Nouvelle Personne',
      role: { fr: '', ar: '' },
      portraitId: null,
      termYears: '',
    });
  });

  it('la fiche d’un nouveau membre reste ouverte quand la liste est relue', async () => {
    await open('EDITOR');
    await click('#board-add-member');

    void fixture.componentInstance.boardList.sortBy('name', 'asc');
    await settle();

    expect(find('#sheet-name')).not.toBeNull();
  });

  it('l’adresse d’un ancien membre ouvre sa fiche dans « Anciens » (FR-009)', async () => {
    await open('EDITOR');

    await TestBed.inject(Router).navigate([], { queryParams: { member: 'f' } });
    await settle();

    expect(find('#list-detail-title')!.textContent).toContain('Fatou Essai');
  });

  it('place une ligne avant ou après une autre', () => {
    expect(placed(['a', 'b', 'c'], 'c', 'a', false)).toEqual(['c', 'a', 'b']);
    expect(placed(['a', 'b', 'c'], 'a', 'b', true)).toEqual(['b', 'a', 'c']);
  });
});
