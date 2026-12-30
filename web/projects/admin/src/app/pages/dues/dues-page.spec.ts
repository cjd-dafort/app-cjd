import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { overview as accounts, wait } from '../cash/cash.testing';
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
    expect(fixture.componentInstance.filter()).toBe('BEHIND');
    expect((fixture.componentInstance as unknown as { list: { tab(): string } }).list.tab()).toBe(
      'BEHIND',
    );
  });

  it('affiche les compteurs, l’encaissé et la liste, et reste accessible', async () => {
    await open();
    expect(root().textContent).toContain('60 %');
    expect(root().textContent).toContain('Aminetou Mint Ahmed');
    expect(root().textContent).toContain('Doit sept. et oct.');
    expect(root().textContent).toContain('Payé jusqu’à déc.');
    await verifyAccessibility(root());
  }, 20_000);

  it('sur ordinateur : grille des mois, les plus gros montants d’abord, onglets (014.5)', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open();
    const rows = () => [...root().querySelectorAll('tbody tr')];
    expect(rows().length).toBe(3);
    expect(rows()[0].textContent).toContain('Aminetou');
    // Chaque case a un signe et un texte (FR-001).
    expect(root().querySelector('[aria-label="sept. : Dû"]')).not.toBeNull();
    expect(root().querySelector('[aria-label="oct. : Partiel, reste 200 MRU"]')).not.toBeNull();
    const tabs = [...root().querySelectorAll('[role=tab]')].map((t) =>
      t.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(tabs).toEqual(['Tous 3', 'En retard ou partiel 2', 'À jour 1', 'Exemptés 0']);
    await verifyAccessibility(root());

    // Une sélection sans retard est annoncée.
    root().querySelector<HTMLInputElement>('tbody tr:last-child input[type=checkbox]')!.click();
    await wait(fixture);
    [...root().querySelectorAll('button')]
      .find((b) => b.textContent!.trim() === 'Relancer')!
      .click();
    await wait(fixture);
    expect(root().querySelector('#dues-notice')!.textContent).toContain(
      'Aucun membre en retard dans la sélection',
    );
    vi.unstubAllGlobals();
  }, 20_000);

  it('mène à l’écran de relance, sauf sans téléphone (SPEC 014.3, US1-1)', async () => {
    const data = dueOverview();
    data.lines[1].phone = null;
    await open('TREASURER', data);
    expect(root().querySelector('[aria-label*="Salou Camara sur WhatsApp"]')).toBeNull();
    const disabled = root().querySelector<HTMLButtonElement>('button[aria-label*="Oumar Ba"]')!;
    expect(disabled.disabled).toBe(true);
    expect(disabled.textContent).toContain('Sans téléphone');
    expect(
      root()
        .querySelector('a[aria-label="Relancer Aminetou Mint Ahmed sur WhatsApp"]')!
        .getAttribute('href'),
    ).toBe(`/dues/remind?member=m1&year=${fixture.componentInstance.year()}`);
  });

  it('signale les membres sans catégorie et le reste d’un mois partiel (US1)', async () => {
    await open('TREASURER', dueOverview({ missingCategory: 2 }));
    const notice = root().querySelector('#dues-missing-category')!;
    expect(notice.textContent).toContain('2');
    expect(notice.querySelector('a')!.getAttribute('href')).toBe('/members');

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

  it('sur ordinateur : filtre par catégorie et par mois dû', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open();
    const choose = async (key: string, value: string) => {
      const select = root().querySelector<HTMLSelectElement>(`#list-filter-${key}`)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await wait(fixture);
    };
    await choose('category', 'BOARD');
    expect(root().querySelector('tbody')!.textContent).toContain('Salou Camara');
    expect(root().querySelectorAll('tbody tr').length).toBe(1);
    await choose('category', '');
    await choose('month', '0');
    expect(root().querySelector('tbody')!.textContent).not.toContain('Salou Camara');
    vi.unstubAllGlobals();
  });

  it('sur ordinateur : la cotisation s’ouvre à côté de la liste et se referme (BO-PC-Cotisations)', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open();
    root().querySelector<HTMLButtonElement>('#row-m1')!.click();
    await wait(fixture);
    const sheet = root().querySelector('bo-due-sheet')!;
    expect(sheet.querySelectorAll('ul li').length).toBe(12);
    expect(sheet.querySelector('#sheet-pay')!.textContent!.trim()).toBe('Encaisser');
    await verifyAccessibility(root());
    // L'étape « Encaisser » prend la place de la cotisation (SPEC 014.4, US1-1).
    sheet.querySelector<HTMLButtonElement>('#sheet-pay')!.click();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(accounts());
    await wait(fixture);
    expect(root().querySelector('#pay-confirm')!.textContent).toMatch(/Encaisser 1\s000/);
    await verifyAccessibility(root());
    root().querySelector<HTMLButtonElement>('#pay-back')!.click();
    await wait(fixture);
    expect(root().querySelector('bo-due-sheet')).not.toBeNull();
    root().querySelector<HTMLButtonElement>('button[aria-label="Fermer le détail"]')!.click();
    await wait(fixture);
    expect(root().querySelector('bo-due-sheet')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('réserve le bouton Barème à l’administrateur', async () => {
    await open('TREASURER');
    expect(root().querySelector('#dues-scale')).toBeNull();
    TestBed.resetTestingModule();
    await open('ADMIN');
    expect(root().querySelector('#dues-scale')).not.toBeNull();
  });
});
