import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { DuesPage } from './dues-page';
import { DueOverview } from './dues.models';
import { dueOverview } from './dues.testing';

describe('DuesPage (cotisations)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<DuesPage>;

  async function open(role: Role = 'TREASURER', data: DueOverview = dueOverview(), url = '/') {
    await TestBed.configureTestingModule({
      imports: [DuesPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    await TestBed.inject(Router).navigateByUrl(url);
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role,
      hasPassword: true,
    });
    fixture = TestBed.createComponent(DuesPage);
    fixture.detectChanges();
    await wait(fixture);
    http.match((r) => r.url === '/api/admin/dues').forEach((r) => r.flush(data));
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;

  afterEach(() => http.verify());

  it('lien « Cotisations en retard » du tableau de bord : filtre « En retard » appliqué (SPEC 011)', async () => {
    await open('TREASURER', dueOverview(), '/?status=LATE');
    expect(fixture.componentInstance.statusFilter()).toBe('LATE');
    expect(fixture.componentInstance.filter()).toBe('BEHIND');
  });

  it('affiche les compteurs, l’encaissé et la liste, et reste accessible', async () => {
    await open();
    expect(root().textContent).toContain('60 %');
    expect(root().textContent).toContain('Aminetou Mint Ahmed');
    // Téléphone : détail sous la pastille ; ordinateur : grille des 12 mois, chaque case nommée.
    expect(root().textContent).toContain('Doit sept. et oct.');
    expect(root().textContent).toContain('Payé jusqu’à déc.');
    expect(root().querySelector('[aria-label="sept. : Dû"]')).not.toBeNull();
    expect(root().querySelectorAll('tbody tr').length).toBe(3);
    await verifyAccessibility(root());
  }, 20_000);

  it('relance avec le message de l’API, sans envoi automatique (US5)', async () => {
    const data = dueOverview();
    data.lines[1].phone = null;
    await open('TREASURER', data);
    const popup = { location: { href: '' }, opener: {}, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    const button = (name: string) =>
      root().querySelector<HTMLButtonElement>(`button[aria-label^="Relancer ${name}"]`);
    expect(button('Salou Camara')).toBeNull();
    // Sans téléphone : bouton désactivé et expliqué.
    expect(button('Oumar Ba')!.disabled).toBe(true);
    expect(button('Oumar Ba')!.textContent).toContain('Sans téléphone');
    button('Aminetou')!.click();
    http.expectOne(`/api/admin/dues/m1/${fixture.componentInstance.year()}/reminder`).flush({
      language: 'AR',
      text: 'x',
      whatsappUrl: 'https://wa.me/22222334455?text=x',
    });
    await wait(fixture);
    expect(popup.location.href).toBe('https://wa.me/22222334455?text=x');
    vi.restoreAllMocks();
  });

  it('signale les membres sans catégorie et le reste d’un mois partiel (US1)', async () => {
    await open('TREASURER', dueOverview({ missingCategory: 2 }));
    const notice = root().querySelector('#dues-missing-category')!;
    expect(notice.textContent).toContain('2');
    expect(notice.querySelector('a')!.getAttribute('href')).toBe('/members');
    expect(root().querySelector('[aria-label="oct. : Partiel, reste 200 MRU"]')).not.toBeNull();
    expect(root().querySelector('#dues-pay')!.getAttribute('href')).toContain('/dues/pay?year=');
  });

  it('filtre sur place, sans requête', async () => {
    await open();
    const input = root().querySelector<HTMLInputElement>('#dues-search')!;
    input.value = 'oumar';
    input.dispatchEvent(new Event('input'));
    await wait(fixture);
    const list = root().querySelector('ul')!;
    expect(list.textContent).toContain('Oumar Ba');
    expect(list.textContent).not.toContain('Aminetou');
    http.expectNone((r) => r.url === '/api/admin/dues');
  });

  it('affiche le repère quand le barème n’est pas fixé', async () => {
    await open(
      'TREASURER',
      dueOverview({
        amountKnown: false,
        scale: {
          graceDays: 30,
          amounts: { STUDENT: null, ACTIVE_MEMBER: null, BOARD: null, SUPPORTER: null },
        },
      }),
    );
    expect(root().textContent).toContain('[MONTANT DE LA COTISATION À CONFIRMER]');
  });

  it('filtre le registre par statut et par catégorie', async () => {
    await open();
    const status = root().querySelector<HTMLSelectElement>('#dues-status')!;
    status.value = 'PARTIAL';
    status.dispatchEvent(new Event('change'));
    await wait(fixture);
    expect(root().querySelector('tbody')!.textContent).toContain('Oumar Ba');
    expect(root().querySelectorAll('tbody tr').length).toBe(1);
    status.value = '';
    status.dispatchEvent(new Event('change'));
    const category = root().querySelector<HTMLSelectElement>('#dues-category')!;
    category.value = 'BOARD';
    category.dispatchEvent(new Event('change'));
    await wait(fixture);
    expect(root().querySelector('tbody')!.textContent).toContain('Salou Camara');
    expect(root().querySelectorAll('tbody tr').length).toBe(1);
  });

  it('réserve le bouton Barème à l’administrateur', async () => {
    await open('TREASURER');
    expect(root().querySelector('#dues-scale')).toBeNull();
    TestBed.resetTestingModule();
    await open('ADMIN');
    expect(root().querySelector('#dues-scale')).not.toBeNull();
  });
});
