import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { Media, MediaPicker } from 'ui';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { Partner } from './board.models';
import { BoardService } from './board.service';
import { PartnerPage } from './partner-page';

const PARTNER: Partner = {
  id: 'p1',
  version: 3,
  name: 'Partenaire d’essai',
  logoId: 'l1',
  logoSrc: '/media/l1.svg',
  link: null,
  visible: true,
  position: 0,
  updatedBy: null,
  updatedAt: null,
  funding: { funded: false, grantTitles: [] },
};

const LOGO = {
  id: 'l1',
  typeMime: 'image/svg+xml',
  ratio: '1:1',
  preview: '/media/l1.svg',
  altFr: null,
  altAr: null,
  variants: [],
  version: 1,
};

describe('PartnerPage (SPEC 007.2)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PartnerPage>;
  let navigate: ReturnType<typeof vi.spyOn>;

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  async function open(options: { id?: string; role?: Role; wide?: boolean; partner?: Partner }) {
    const { id, role = 'ADMIN', wide = false, partner = PARTNER } = options;
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    }));
    TestBed.configureTestingModule({
      imports: [PartnerPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Compte d’essai',
      initials: 'CE',
      role,
      hasPassword: true,
    });
    fixture = TestBed.createComponent(PartnerPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await wait(fixture);
    if (id) {
      http.expectOne(`/api/admin/partners/${id}`).flush(partner);
      await wait(fixture);
      http.expectOne('/api/admin/media/l1').flush(LOGO);
      await wait(fixture);
    }
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const element = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  function type(selector: string, value: string) {
    const field = element<HTMLInputElement>(selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  it('ajoute un partenaire : erreurs sous les champs et focus sur la première (US1.5)', async () => {
    await open({});
    expect(element('h1').textContent).toContain('Ajouter un partenaire');
    expect(element('#partner-delete')).toBeNull();

    element('#partner-save').click();
    await wait(fixture);
    http.expectOne({ method: 'POST', url: '/api/admin/partners' }).flush(
      {
        errors: [
          { field: 'name', message: 'Saisissez le nom' },
          { field: 'logoId', message: 'Ajoutez un logo' },
        ],
      },
      { status: 422, statusText: 'x' },
    );
    await wait(fixture);

    expect(element('#partner-logo-error').textContent).toContain('Ajoutez un logo');
    expect(root().textContent).toContain('Saisissez le nom');
    expect(document.activeElement?.id).toBe('partner-logo-choose');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('enregistre le masquage et revient à la liste (US1.1, US1.2)', async () => {
    await open({ id: 'p1' });
    const toggle = element<HTMLInputElement>('#partner-visible');
    expect(root().textContent).toContain('Logo affiché dans « Ils nous accompagnent ».');

    toggle.click();
    await wait(fixture);
    expect(root().textContent).toContain('Masqué du site, gardé ici.');
    type('#partner-link', 'https://exemple.org');
    element('#partner-save').click();
    await wait(fixture);

    const request = http.expectOne({ method: 'PUT', url: '/api/admin/partners/p1' });
    expect(request.request.body).toEqual({
      name: PARTNER.name,
      logoId: 'l1',
      link: 'https://exemple.org',
      visible: false,
      version: 3,
    });
    request.flush(PARTNER);
    await wait(fixture);

    expect(navigate).toHaveBeenCalledWith(['/board'], { fragment: 'partners' });
    expect(TestBed.inject(BoardService).notice()).toContain('enregistré');
  });

  it('signale une subvention, avec son intitulé pour un administrateur (US1.3)', async () => {
    await open({
      id: 'p1',
      partner: { ...PARTNER, funding: { funded: true, grantTitles: ['Cours d’essai'] } },
    });

    expect(element('#partner-funding').textContent).toContain(
      'bailleur de la subvention « Cours d’essai » : le nom reste lié',
    );
  });

  it('sans intitulé pour un éditeur, qui ne peut pas supprimer (US1.3, FR-001, FR-004)', async () => {
    await open({
      id: 'p1',
      role: 'EDITOR',
      partner: { ...PARTNER, funding: { funded: true, grantTitles: [] } },
    });

    expect(element('#partner-funding').textContent).toContain('bailleur d’une subvention');
    expect(element('#partner-delete')).toBeNull();
  });

  it('propose le masquage avant de supprimer, puis supprime (FR-001)', async () => {
    await open({ id: 'p1' });

    element('#partner-delete').click();
    await wait(fixture);
    expect(element('#confirmation-delete-partner').textContent).toContain(
      'désactivez plutôt « Visible sur le site »',
    );
    expect(document.activeElement?.id).toBe('partner-delete-cancel'); // SPEC 027
    element('#partner-delete-confirm').click();
    await wait(fixture);
    http.expectOne({ method: 'DELETE', url: '/api/admin/partners/p1' }).flush(null);
    await wait(fixture);

    expect(navigate).toHaveBeenCalledWith(['/board'], { fragment: 'partners' });
    expect(TestBed.inject(BoardService).notice()).toContain('est supprimé');
  });

  it('remplace le logo et enregistre le nouveau média', async () => {
    await open({ id: 'p1' });
    const picker = fixture.debugElement.query(By.directive(MediaPicker));
    (picker.componentInstance as MediaPicker).media.set({ ...LOGO, id: 'l2' } as unknown as Media);
    await wait(fixture);
    element('#partner-save').click();
    await wait(fixture);

    const request = http.expectOne({ method: 'PUT', url: '/api/admin/partners/p1' });
    expect(request.request.body.logoId).toBe('l2');
    request.flush(PARTNER);
    await wait(fixture);
  });

  it('partenaire introuvable : une alerte, pas de formulaire, rien à enregistrer', async () => {
    await open({});
    fixture.componentRef.setInput('id', 'absent');
    fixture.componentInstance.ngOnInit();
    await wait(fixture);
    http
      .expectOne('/api/admin/partners/absent')
      .flush({ detail: 'Partenaire introuvable.' }, { status: 404, statusText: 'x' });
    await wait(fixture);

    expect(element('[role="alert"]').textContent!.trim()).not.toBe('');
    expect(element('#partner-form')).toBeNull();
    expect(element<HTMLButtonElement>('#partner-save').disabled).toBe(true);
  });

  it('suppression refusée : l’erreur s’affiche et le focus revient sur « Supprimer »', async () => {
    await open({ id: 'p1' });
    element('#partner-delete').click();
    await wait(fixture);
    element('#partner-delete-confirm').click();
    await wait(fixture);
    http
      .expectOne({ method: 'DELETE', url: '/api/admin/partners/p1' })
      .flush({}, { status: 500, statusText: 'x' });
    await wait(fixture);

    expect(element('[role="alert"]').textContent!.trim()).not.toBe('');
    expect(document.activeElement?.id).toBe('partner-delete');
  });

  it('après un conflit, « Recharger » relit le partenaire', async () => {
    await open({ id: 'p1' });
    element('#partner-save').click();
    await wait(fixture);
    http
      .expectOne({ method: 'PUT', url: '/api/admin/partners/p1' })
      .flush({ updatedAt: '2026-12-24T10:00:00Z' }, { status: 409, statusText: 'x' });
    await wait(fixture);

    element('#reload-conflict').click();
    await wait(fixture);
    http.expectOne('/api/admin/partners/p1').flush(PARTNER);
    await wait(fixture);
    http.expectOne('/api/admin/media/l1').flush(LOGO);
    await wait(fixture);
    expect(document.activeElement?.id).toBe('partner-name');
  });

  it('a une page accessible, au téléphone (barre en bas) et sur ordinateur (fil d’Ariane)', async () => {
    await open({ id: 'p1' });
    expect(element('#partner-back')).not.toBeNull();
    await verifyAccessibility(root());

    TestBed.resetTestingModule();
    await open({ id: 'p1', wide: true });
    expect(element('nav[aria-label="Fil d’Ariane"]')).not.toBeNull();
    expect(element('#partner-back')).toBeNull();
    await verifyAccessibility(root());
  });
});
