import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { summary } from '../dues/dues.testing';
import { MembersPage } from './members-page';
import { MembersView } from './members-view';

describe('MembersPage (registre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MembersPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MembersPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MembersPage);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/members').flush([
      summary({ memberNumber: 'CJD-0014' }),
      summary({ id: 'm2', name: 'Fatimétou Sy', phone: null, dueStatus: 'UP_TO_DATE' }),
      summary({
        id: 'm3',
        name: 'Ancien Membre',
        phone: '44556677',
        status: 'FORMER',
        dueStatus: null,
      }),
    ]);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const list = () => (fixture.nativeElement as HTMLElement).querySelector('ul')!;

  async function search(text: string) {
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#members-search',
    )!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  it('montre les actifs par défaut, et reste accessible', async () => {
    expect(list().textContent).toContain('Aminetou');
    expect(list().textContent).not.toContain('Ancien Membre');
    // Téléphone absent des classeurs repris (SPEC 038, US1).
    expect(list().textContent).toContain('Téléphone [À CONFIRMER]');
    await verifyAccessibility(fixture.nativeElement);
  });

  it('filtre sans tenir compte de la casse ni des accents, sans requête', async () => {
    await search('FATIMETOU');
    expect(list().textContent).toContain('Fatimétou Sy');
    expect(list().textContent).not.toContain('Aminetou');
    await search('22 33');
    expect(list().textContent).toContain('Aminetou');
    http.expectNone('/api/admin/members');
  });

  it('montre numéro, catégorie, statut de cotisation et effectifs (SPEC 014.1, US1-1)', async () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(list().textContent).toContain('CJD-0014');
    expect(list().textContent).toContain('Sans numéro');
    expect(list().textContent).toContain('[À CONFIRMER]');
    expect(root.textContent).toContain('Actifs · 2');
    expect(root.textContent).toContain('Anciens · 1');
    // Pastille à initiales : couleur du statut (planche BO-Mobile-Registre).
    expect(root.querySelector('#member-row-m2 ui-avatar')!.className).toContain('text-success');
  });

  it('à la fermeture d’une fiche, rend le focus à la ligne, sinon à la recherche', async () => {
    const page = fixture.componentInstance as unknown as {
      opened(id: string): void;
      childClosed(): void;
    };
    const root = fixture.nativeElement as HTMLElement;
    page.opened('m2');
    page.childClosed();
    await wait(fixture);
    expect(document.activeElement).toBe(root.querySelector('#member-row-m2'));
    page.childClosed();
    await wait(fixture);
    expect(document.activeElement).toBe(root.querySelector('#members-search'));
  });

  it('retrouve un membre par son numéro CJD (FR-003)', async () => {
    await search('cjd 14');
    expect(list().textContent).toContain('Aminetou');
    expect(list().textContent).not.toContain('Fatimétou');
  });
});

describe('MembersPage (ordinateur)', () => {
  let http: HttpTestingController;

  async function open(role: Role) {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [MembersPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role,
      hasPassword: true,
    });
    const fixture = TestBed.createComponent(MembersPage);
    fixture.detectChanges();
    http
      .expectOne('/api/admin/members')
      .flush([
        summary({ category: 'STUDENT', memberNumber: 'CJD-0014' }),
        summary({ id: 'm2', name: 'Fatimétou Sy', category: 'BOARD', phone: null }),
      ]);
    await wait(fixture);
    return fixture;
  }

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const rows = (root: HTMLElement) => root.querySelectorAll('tbody tr').length;
  const choose = async (fixture: ComponentFixture<MembersPage>, id: string, value: string) => {
    const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(id)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await wait(fixture);
  };

  it('montre les onglets, filtre par catégorie et exporte pour l’administrateur', async () => {
    const fixture = await open('ADMIN');
    const root = fixture.nativeElement as HTMLElement;
    const tabs = () =>
      [...root.querySelectorAll('[role=tab]')].map((t) =>
        t.textContent!.replace(/\s+/g, ' ').trim(),
      );
    expect(tabs()).toEqual(['Actifs 2', 'Anciens 0', 'Tous 2']);
    expect(rows(root)).toBe(2);
    expect(root.querySelector('tbody')!.textContent).toContain('[À CONFIRMER]');
    await verifyAccessibility(root);
    await choose(fixture, '#list-filter-category', 'BOARD');
    expect(rows(root)).toBe(1);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    root.querySelector<HTMLButtonElement>('[data-list-export]')!.click();
    await wait(fixture);
    [...root.querySelectorAll('button')]
      .find((button) => button.textContent!.trim() === 'Excel (.xlsx)')!
      .click();
    await wait(fixture);
    // Le fichier contient les lignes affichées, ce que le menu annonce.
    const request = http.expectOne('/api/admin/members/export.xlsx');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.ids).toHaveLength(1);
    request.flush(new Blob());
    await wait(fixture);
    vi.restoreAllMocks();
  });

  it('filtre par cotisation et relance les retards de la sélection', async () => {
    const fixture = await open('ADMIN');
    const root = fixture.nativeElement as HTMLElement;
    await choose(fixture, '#list-filter-due', 'UP_TO_DATE');
    expect(rows(root)).toBe(0);
    await choose(fixture, '#list-filter-due', '');
    root.querySelector<HTMLInputElement>('tbody input[type=checkbox]')!.click();
    await wait(fixture);
    const button = [...root.querySelectorAll('button')].find(
      (b) => b.textContent!.trim() === 'Relancer',
    )!;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button.click();
    await wait(fixture);
    // La sélection (Aminetou) est en retard par défaut dans la fixture : la relance s'ouvre sur elle.
    // Sur grand écran, la fiche s'ouvre sur le membre et porte l'étape (SPEC 014.4).
    expect(navigate).toHaveBeenCalledWith(['/members', 'm1']);
    const view = fixture.debugElement.injector.get(MembersView);
    expect(view.queue.step()).toBe('remind');
    expect(view.queue.current()).toBe('m1');
  });

  it('annonce un export en échec, puis efface le message à l’action suivante', async () => {
    const fixture = await open('ADMIN');
    const root = fixture.nativeElement as HTMLElement;
    const exportAll = async () => {
      root.querySelector<HTMLButtonElement>('[data-list-export]')!.click();
      await wait(fixture);
      [...root.querySelectorAll('button')]
        .find((button) => button.textContent!.trim() === 'Excel (.xlsx)')!
        .click();
      await wait(fixture);
      return http.expectOne('/api/admin/members/export.xlsx');
    };
    const alert = () => root.querySelector('#members-notice [role=alert]')!;

    (await exportAll()).flush(new Blob(), { status: 500, statusText: 'Erreur' });
    await wait(fixture);
    expect(alert().getAttribute('role')).toBe('alert');
    expect(alert().textContent!.trim()).not.toBe('');

    await choose(fixture, '#list-filter-category', 'BOARD');
    expect(alert().textContent!.trim()).toBe('');

    (await exportAll()).flush(new Blob(), { status: 500, statusText: 'Erreur' });
    await wait(fixture);
    expect(alert().textContent!.trim()).not.toBe('');

    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    (await exportAll()).flush(new Blob());
    await wait(fixture);
    expect(alert().textContent!.trim()).toBe('');
  });

  it('n’offre pas l’export au trésorier (FR-001)', async () => {
    const root = (await open('TREASURER')).nativeElement as HTMLElement;
    expect(root.querySelector('[data-list-export]')).toBeNull();
  });
});
