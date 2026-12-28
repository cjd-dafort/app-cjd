import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { LeaveConfirm } from '../../../shared/unsaved-changes';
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

  it('un nouveau membre créé « Ancien » n’est jamais publié (BO-PC-Bureau-Membre)', async () => {
    await open('EDITOR');
    await click('#board-add-member');
    expect(root().textContent).toContain('Position 3 sur le site');

    await type('#sheet-name', 'Ancienne Personne');
    await type('#sheet-status', 'FORMER');
    expect(root().textContent).toContain('Absent du site');
    expect(root().textContent).not.toContain('Position 3 sur le site');
    await click('#sheet-save');
    const request = http.expectOne({ method: 'POST', url: '/api/admin/board-members' });
    expect(request.request.body.status).toBe('FORMER');
    request.flush(boardMember({ id: 'n', status: 'FORMER' }));
    await settle();
    flushLists();
    await settle();
    expect(TestBed.inject(UndoToast).message()).toBe('Ajouté aux « Anciens », absent du site');
  });

  it('l’adresse suit la rubrique, pour que le menu marque la bonne entrée', async () => {
    await open();
    await click('#rubric-partners');
    expect(TestBed.inject(Router).url).toContain('#partners');

    await click('#rubric-board');
    expect(TestBed.inject(Router).url).not.toContain('#partners');
  });

  it('la fiche d’un nouveau membre reste ouverte quand la liste est relue', async () => {
    await open('EDITOR');
    await click('#board-add-member');

    void fixture.componentInstance.boardList.sortBy('name', 'asc');
    await settle();

    expect(find('#sheet-name')).not.toBeNull();
  });

  it('un lien vers un partenaire marque « Partenaires » dans le menu', async () => {
    await open('EDITOR');

    await TestBed.inject(Router).navigate([], { queryParams: { partner: 'p' } });
    await settle();

    expect(TestBed.inject(Router).url).toContain('#partners');
  });

  it('l’adresse d’un ancien membre ouvre sa fiche dans « Anciens » (FR-009)', async () => {
    await open('EDITOR');

    await TestBed.inject(Router).navigate([], { queryParams: { member: 'f' } });
    await settle();

    expect(find('#list-detail-title')!.textContent).toContain('Fatou Essai');
  });

  async function navigate(extras: object) {
    await TestBed.inject(Router).navigate([], extras);
    await settle();
  }

  const openRow = async (id: string) => {
    await click(`#row-${id}`);
    for (const request of http.match((r) => r.url.startsWith('/api/admin/members'))) {
      request.flush([]);
    }
    await settle();
  };

  it('le menu « Partenaires » change de rubrique sur l’écran déjà affiché', async () => {
    await open('EDITOR');

    await navigate({ fragment: 'partners' });
    expect(find('#rubric-partners')!.getAttribute('aria-selected')).toBe('true');
    await navigate({});
    expect(find('#rubric-board')!.getAttribute('aria-selected')).toBe('true');
  });

  it('« Enregistrer » reste grisé sans changement, et la saisie est protégée (US2.3, US2.7)', async () => {
    await open('EDITOR');
    await openRow('a');
    expect(find('#sheet-save')!.getAttribute('aria-disabled')).toBe('true');

    await type('#sheet-name', 'Autre Nom');
    expect(find('#sheet-save')!.getAttribute('aria-disabled')).toBeNull();
    const ask = vi.spyOn(TestBed.inject(LeaveConfirm), 'ask').mockResolvedValue(false);
    await click('#sheet-cancel');

    expect(ask).toHaveBeenCalled();
    expect(find<HTMLInputElement>('#sheet-name')!.value).toBe('Autre Nom');
    ask.mockResolvedValue(true);
    await click('#sheet-cancel');
    expect(find('#sheet-name')).toBeNull();
  });

  it('un membre enregistré peut être annulé avec la version rendue (US2.2)', async () => {
    await open('EDITOR');
    await openRow('a');
    await type('#sheet-name', 'Autre Nom');
    await click('#sheet-save');
    http
      .expectOne({ method: 'PUT', url: '/api/admin/board-members/a' })
      .flush({ ...MEMBERS[0], version: 9 });
    await settle();
    flushLists();
    await settle();

    TestBed.inject(UndoToast).runUndo();
    await settle();

    const undo = http.expectOne({ method: 'PUT', url: '/api/admin/board-members/a' });
    expect(undo.request.body).toMatchObject({ name: 'Aminata Essai', version: 9 });
  });

  it('un refus relie le message au champ et y place le focus', async () => {
    await open('EDITOR');
    await openRow('a');
    await type('#sheet-name', 'Autre Nom');
    await click('#sheet-save');
    http
      .expectOne({ method: 'PUT', url: '/api/admin/board-members/a' })
      .flush(
        { errors: [{ field: 'name', message: 'Nom refusé' }] },
        { status: 422, statusText: 'x' },
      );
    await settle();

    const field = find('#sheet-name')!;
    expect(field.getAttribute('aria-describedby')).toBe('sheet-error-name');
    expect(find('#sheet-error-name')!.textContent).toContain('Nom refusé');
    expect(document.activeElement).toBe(field);
  });

  it('l’annulation du passage groupé envoie les versions issues de ce passage (US1.4)', async () => {
    await open('EDITOR');
    const list = fixture.componentInstance.boardList;
    list.select(new Set(['a', 'b']));
    await settle();
    [...root().querySelectorAll('button')]
      .find((b) => b.textContent!.includes('Passer en'))!
      .click();
    await settle();
    const first = http.expectOne({ method: 'PUT', url: '/api/admin/board-members/status' });
    expect(first.request.body.status).toBe('FORMER');
    first.flush(null);
    await settle();
    flushLists([]);
    await settle();

    TestBed.inject(UndoToast).runUndo();
    await settle();

    const undo = http.expectOne({ method: 'PUT', url: '/api/admin/board-members/status' });
    expect(undo.request.body).toEqual({
      items: [
        { id: 'a', version: 5 },
        { id: 'b', version: 5 },
      ],
      status: 'ACTIVE',
      order: ['a', 'b'],
    });
  });

  it('un ancien est réactivé par sa fiche (US4.3)', async () => {
    await open('EDITOR');
    await navigate({ queryParams: { member: 'f' } });
    await type('#sheet-status', 'ACTIVE');
    await click('#sheet-save');

    const request = http.expectOne({ method: 'PUT', url: '/api/admin/board-members/f' });
    expect(request.request.body.status).toBe('ACTIVE');
  });

  it('un administrateur relie la fiche du registre (US2.6)', async () => {
    await open('ADMIN');
    await click('#row-a');
    for (const request of http.match((r) => r.url.startsWith('/api/admin/members'))) {
      request.flush([{ id: 'r1', name: 'Fiche Essai', memberNumber: 'CJD-0001' }]);
    }
    await settle();
    await type('#sheet-registry', 'r1');
    await click('#sheet-save');

    const request = http.expectOne({ method: 'PUT', url: '/api/admin/board-members/a' });
    expect(request.request.body.registryLink).toEqual({ memberId: 'r1' });
  });

  it('un nouveau partenaire exige un logo, et la note bailleur s’affiche (US3.1, US3.4)', async () => {
    await open('EDITOR');
    await click('#rubric-partners');
    await openRow('p');
    expect(root().textContent).toContain('aussi bailleur de la subvention « Essai »');

    await click('#board-add-partner');
    await settle();
    await type('#sheet-name', 'Sans logo');

    expect(find('#sheet-save')!.getAttribute('aria-disabled')).toBe('true');
  });

  it('les publics changent d’ordre, et la liste s’exporte (US6.3, FR-010)', async () => {
    await open('ADMIN');
    await click('#rubric-audiences');
    find('#move-PUBLIC')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await settle();
    const order = http.expectOne('/api/admin/audiences/order');
    expect(order.request.body).toEqual({ keys: ['NGO', 'PUBLIC', 'COMPANY', 'INSTITUTION'] });

    void fixture.componentInstance['export']('xlsx');
    await settle();
    const file = http.expectOne('/api/admin/audiences/export.xlsx');
    expect(file.request.body).toEqual({ keys: ['PUBLIC', 'NGO', 'COMPANY', 'INSTITUTION'] });
  });

  it('place une ligne avant ou après une autre', () => {
    expect(placed(['a', 'b', 'c'], 'c', 'a', false)).toEqual(['c', 'a', 'b']);
    expect(placed(['a', 'b', 'c'], 'a', 'b', true)).toEqual(['b', 'a', 'c']);
  });
});
