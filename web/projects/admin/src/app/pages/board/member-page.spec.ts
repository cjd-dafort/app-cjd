import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { BoardMember } from './board.models';
import { BoardService } from './board.service';
import { boardMember, prepare } from './board.testing';
import { MemberPage } from './member-page';

const PORTRAIT = {
  id: 'i1',
  typeMime: 'image/jpeg',
  ratio: '1:1',
  preview: '/media/i1.webp',
  altFr: null,
  altAr: null,
  variants: [],
  version: 1,
};
const URL = '/api/admin/board-members';

describe('MemberPage (SPEC 007.1)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MemberPage>;
  let navigate: ReturnType<typeof vi.spyOn>;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  async function open(options: { member?: BoardMember; role?: Role; wide?: boolean } = {}) {
    const { member } = options;
    fixture = prepare(MemberPage, options);
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentRef.setInput('id', member?.id);
    fixture.detectChanges();
    await wait(fixture);
    if (member) {
      http.expectOne(`${URL}/${member.id}`).flush(member);
      await wait(fixture);
    }
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const element = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  async function type(selector: string, value: string) {
    const field = element<HTMLInputElement>(selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  async function click(selector: string) {
    element(selector).click();
    await wait(fixture);
  }

  it('ajoute un membre et revient à la liste (US1.1)', async () => {
    await open();
    expect(element('h1').textContent).toContain('Ajouter un membre du bureau');
    expect(element('#member-status-ACTIVE')).toBeNull();
    expect(element('#member-delete')).toBeNull();
    await type('#member-name', 'Nouveau');
    await type('#member-role-fr', 'Fonction');
    expect(root().textContent).toContain('sur le site arabe, la fonction ne sera pas affichée');
    await type('#member-role-ar', 'وظيفة');

    await click('#member-save');

    const request = http.expectOne({ method: 'POST', url: URL });
    expect(request.request.body).toEqual({
      name: 'Nouveau',
      role: { fr: 'Fonction', ar: 'وظيفة' },
      portraitId: null,
    });
    request.flush(boardMember());
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/board']);
    expect(TestBed.inject(BoardService).notice()).toContain('enregistré');
  });

  it('erreurs sous les champs, focus sur la première (US1.5)', async () => {
    await open();
    await click('#member-save');
    http.expectOne({ method: 'POST', url: URL }).flush(
      {
        errors: [
          { field: 'role.fr', message: 'La fonction est obligatoire' },
          { field: 'name', message: 'Le nom est obligatoire' },
        ],
      },
      { status: 422, statusText: 'x' },
    );
    await wait(fixture);

    expect(element('#member-name-error').textContent).toContain('Le nom est obligatoire');
    expect(element('#member-role-fr-error').textContent).toContain('obligatoire');
    expect(document.activeElement?.id).toBe('member-name');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('enregistre le statut « Ancien » avec les autres champs (US1.2)', async () => {
    await open({ member: boardMember(), role: 'EDITOR' });
    expect(element('#member-status-hint').textContent).toContain('Affiché dans « L’équipe »');

    await click('#member-status-FORMER');
    expect(element('#member-status-hint').textContent).toContain('Retiré du site');
    await click('#member-save');

    const request = http.expectOne({ method: 'PUT', url: `${URL}/b1` });
    expect(request.request.body).toEqual({
      name: 'Membre d’essai',
      role: { fr: 'Fonction d’essai', ar: 'وظيفة' },
      portraitId: null,
      version: 4,
      status: 'FORMER',
    });
    request.flush(boardMember({ status: 'FORMER' }));
    await wait(fixture);
  });

  it('la confirmation propose « Ancien », puis supprime (US1.4, FR-005)', async () => {
    await open({ member: boardMember() });
    await click('#member-delete');
    const dialog = element('#confirmation-delete-member').textContent!;
    expect(dialog).toContain('passez plutôt le membre en « Ancien »');
    expect(dialog).toContain('inscrite au journal');
    expect(document.activeElement?.id).toBe('member-delete-cancel'); // SPEC 027

    await click('#member-delete-confirm');
    http.expectOne({ method: 'DELETE', url: `${URL}/b1` }).flush(null);
    await wait(fixture);

    expect(navigate).toHaveBeenCalledWith(['/board']);
    expect(TestBed.inject(BoardService).notice()).toContain('est supprimé');
  });

  it('suppression refusée : l’erreur s’affiche et le focus revient sur « Supprimer »', async () => {
    await open({ member: boardMember() });
    await click('#member-delete');
    await click('#member-delete-confirm');
    http
      .expectOne({ method: 'DELETE', url: `${URL}/b1` })
      .flush({}, { status: 500, statusText: 'x' });
    await wait(fixture);

    expect(element('[role="alert"]').textContent!.trim()).not.toBe('');
    expect(document.activeElement?.id).toBe('member-delete');
  });

  it('un éditeur ne supprime pas et ne voit pas la fiche liée (FR-005, FR-006)', async () => {
    await open({
      member: boardMember({ registryLink: { linked: true, member: null } }),
      role: 'EDITOR',
    });

    expect(element('#member-delete')).toBeNull();
    expect(element('#member-registry-choose')).toBeNull();
    expect(element('#member-registry-readonly').textContent).toContain('Une fiche du registre');
  });

  it('n’envoie le lien au registre que s’il change (FR-001)', async () => {
    const sheet = { id: 'r1', name: 'Fiche d’essai', memberNumber: 'CJD-0042' };
    await open({ member: boardMember({ registryLink: { linked: true, member: sheet } }) });
    expect(element('#member-registry-current').textContent).toContain('Fiche d’essai · CJD-0042');
    await click('#member-save');
    const unchanged = http.expectOne({ method: 'PUT', url: `${URL}/b1` });
    expect(unchanged.request.body.registryLink).toBeUndefined();
    unchanged.flush({}, { status: 500, statusText: 'x' });
    await wait(fixture);

    await click('#member-registry-remove');
    await click('#member-save');
    const removed = http.expectOne({ method: 'PUT', url: `${URL}/b1` });
    expect(removed.request.body.registryLink).toEqual({ memberId: null });
    removed.flush(
      { errors: [{ field: 'registryLink', message: 'Cette fiche n’existe plus' }] },
      { status: 422, statusText: 'x' },
    );
    await wait(fixture);
    expect(element('#member-registry-error').textContent).toContain('n’existe plus');
    expect(document.activeElement?.id).toBe('member-registry-choose');
  });

  it('l’aperçu suit la saisie : initiales, nom, fonctions FR et AR (FR-002)', async () => {
    await open({ member: boardMember(), wide: true });
    expect(element('#member-preview-role-ar').textContent).toContain('وظيفة');

    await type('#member-name', 'Autre Nom');
    await type('#member-role-fr', 'Autre fonction');
    await type('#member-role-ar', '');

    expect(element('#member-preview-name').textContent).toContain('Autre Nom');
    expect(element('#member-preview-role-fr').textContent).toContain('Autre fonction');
    expect(element('#member-preview-role-ar')).toBeNull();
    expect(element('section[aria-labelledby="member-preview-heading"]').textContent).toContain(
      'AN',
    );
  });

  it('garde un portrait illisible, et l’enlève avec « Retirer »', async () => {
    await open({ member: boardMember({ portraitId: 'i1' }) });
    http.expectOne('/api/admin/media/i1').flush({}, { status: 500, statusText: 'x' });
    await wait(fixture);
    await click('#member-save');
    const kept = http.expectOne({ method: 'PUT', url: `${URL}/b1` });
    expect(kept.request.body.portraitId).toBe('i1');
    kept.flush(boardMember());
    await wait(fixture);

    TestBed.resetTestingModule();
    await open({ member: boardMember({ portraitId: 'i1' }) });
    http.expectOne('/api/admin/media/i1').flush(PORTRAIT);
    await wait(fixture);
    await click('#member-portrait-remove');
    await click('#member-save');
    const removed = http.expectOne({ method: 'PUT', url: `${URL}/b1` });
    expect(removed.request.body.portraitId).toBeNull();
    removed.flush(boardMember());
    await wait(fixture);
  });

  it('membre introuvable : une alerte, pas de formulaire, rien à enregistrer', async () => {
    await open();
    fixture.componentRef.setInput('id', 'absent');
    fixture.componentInstance.ngOnInit();
    await wait(fixture);
    http
      .expectOne(`${URL}/absent`)
      .flush({ detail: 'Membre introuvable.' }, { status: 404, statusText: 'x' });
    await wait(fixture);

    expect(element('[role="alert"]').textContent!.trim()).not.toBe('');
    expect(element('#member-form')).toBeNull();
    expect(element<HTMLButtonElement>('#member-save').disabled).toBe(true);
  });

  it('après un conflit, « Recharger » relit le membre', async () => {
    await open({ member: boardMember() });
    await click('#member-save');
    http
      .expectOne({ method: 'PUT', url: `${URL}/b1` })
      .flush({ updatedAt: '2026-12-24T10:00:00Z' }, { status: 409, statusText: 'x' });
    await wait(fixture);

    await click('#reload-conflict');
    http.expectOne(`${URL}/b1`).flush(boardMember({ name: 'Relu' }));
    await wait(fixture);
    expect(element<HTMLInputElement>('#member-name').value).toBe('Relu');
    expect(document.activeElement?.id).toBe('member-name');
  });

  it('est accessible, au téléphone et sur ordinateur', async () => {
    await open({ member: boardMember() });
    expect(element('#member-back').getAttribute('href')).toBe('/board');
    await verifyAccessibility(root());

    TestBed.resetTestingModule();
    await open({ member: boardMember(), wide: true });
    expect(element('nav[aria-label="Fil d’Ariane"]').textContent).toContain('Membre');
    await verifyAccessibility(root());
  });
});
