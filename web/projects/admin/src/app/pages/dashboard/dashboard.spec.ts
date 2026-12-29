import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me, Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { Dashboard } from './dashboard';
import { Dashboard as DashboardData } from './dashboard.models';

const NOW = new Date().toISOString();

function user(role: Role): Me {
  return { id: 'u1', name: 'Salou Camara', initials: 'SC', role, hasPassword: true };
}

const EDITORIAL: DashboardData = {
  firstName: 'Salou',
  todo: [
    { type: 'NEW_MESSAGES', count: 3, titles: [] },
    {
      type: 'MISSING_ARABIC',
      kind: 'ACTION',
      count: 1,
      titles: ['Journée d’orientation'],
      itemId: 'a1',
    },
  ],
  activity: [
    {
      actorName: 'Fatoumata',
      label: 'Action « Soutien » : publiée',
      contentType: 'ACTION',
      at: NOW,
    },
  ],
  tiles: { actions: { published: 7, drafts: 1 } },
};

const FINANCE: DashboardData = {
  firstName: 'Awa',
  todo: [
    { type: 'LATE_DUES', count: 9, titles: [], period: '2026-2027', amount: 4000 },
    { type: 'DUES_TO_REMIND', count: 9, titles: [], period: '2026-2027', amount: 4000 },
    { type: 'EXPENSES_TO_VALIDATE', count: 2, titles: [], amount: 20500 },
  ],
  activity: [],
  tiles: {
    available: { total: 217950, monthIncome: 62500, monthExpense: 28900 },
    dues: { collected: 37000, expected: 41000 },
    members: { active: 41, upToDate: 32 },
  },
  accounts: [{ name: 'Espèces', balance: 52000 }],
};

function desktop(): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
import { desktopTodo } from './todo-links';

describe('Tableau de bord (SPEC 011)', () => {
  afterEach(() => vi.unstubAllGlobals());

  async function create(role: Role, data: DashboardData | 'error') {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(SessionService).user.set(user(role));
    const fixture = TestBed.createComponent(Dashboard);
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne('/api/admin/dashboard');
    if (data === 'error') {
      request.flush(null, { status: 500, statusText: 'Erreur' });
    } else {
      request.flush(data);
    }
    await fixture.whenStable();
    fixture.detectChanges();
    http.verify();
    return fixture.nativeElement as HTMLElement;
  }

  it('une seule requête ; salutation et nombre de choses à faire (scénario 1)', async () => {
    const root = await create('EDITOR', EDITORIAL);
    expect(root.querySelector('h1.lg\\:hidden, div.lg\\:hidden h1')!.textContent).toContain(
      'Bonjour, Salou',
    );
    expect(root.querySelector('[data-testid=summary]')!.textContent).toContain(
      '4 choses demandent votre attention.',
    );
  });

  it('chaque élément est un lien vers l’écran de traitement', async () => {
    const root = await create('EDITOR', EDITORIAL);
    expect(root.querySelector('[data-testid=todo-NEW_MESSAGES]')!.getAttribute('href')).toBe(
      '/messages',
    );
    const translation = root.querySelector('[data-testid=todo-MISSING_ARABIC]')!;
    expect(translation.getAttribute('href')).toBe('/actions/a1/edit');
    expect(translation.textContent).toContain('1 traduction arabe manquante');
    expect(translation.textContent).toContain('Journée d’orientation');
  });

  it('rien à faire : « Tout est à jour » (scénario 4)', async () => {
    const root = await create('EDITOR', { ...EDITORIAL, todo: [] });
    expect(root.querySelector('[data-testid=all-done]')!.textContent).toContain('Tout est à jour');
    expect(root.querySelector('[data-testid=summary]')!.textContent).toContain('Tout est à jour.');
  });

  it('raccourcis de création (US3) pour l’éditeur', async () => {
    const root = await create('EDITOR', EDITORIAL);
    const links = [...root.querySelectorAll('[data-testid=shortcuts] a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toEqual(['/actions/new', '/news/new']);
  });

  it('trésorier au téléphone : ni raccourcis ni recherche, sa relance seulement', async () => {
    const root = await create('TREASURER', FINANCE);
    expect(root.querySelector('[data-testid=shortcuts]')).toBeNull();
    expect(root.querySelector('[data-testid=tiles]')).toBeNull();
    expect(root.querySelector('bo-dashboard-search')).toBeNull();
    expect(root.querySelector('[data-testid=todo-LATE_DUES]')!.getAttribute('href')).toBe(
      '/dues?status=LATE',
    );
    expect(root.textContent).toContain('Aucune activité récente');
  });

  it('ordinateur : repères, comptes, raccourcis et tâches par urgence (SPEC 030)', async () => {
    desktop();
    const root = await create('TREASURER', FINANCE);
    const tiles = root.querySelector('[data-testid=tiles]')!.textContent!;
    expect(tiles).toContain('Disponible');
    expect(tiles).toContain('90 %');
    expect(tiles).toContain('dont 32 à jour');
    expect(tiles).not.toContain('Actions sur le site');
    expect(root.querySelector('#accounts-title')).not.toBeNull();
    const header = [...root.querySelectorAll('header a')].map((a) => a.textContent!.trim());
    expect(header).toEqual(['Dépense', 'Encaisser une cotisation']);
    const todos = [...root.querySelectorAll('[data-testid^=todo-]')].map((a) =>
      a.getAttribute('data-testid'),
    );
    expect(todos).toEqual(['todo-EXPENSES_TO_VALIDATE', 'todo-DUES_TO_REMIND']);
    expect(root.textContent).toContain('Relancer 9 cotisations');
    expect(root.textContent).not.toContain('Tout le journal');
  });

  it('ordinateur, éditeur : « Nouvelle action », recherche, ni finance ni comptes', async () => {
    desktop();
    const root = await create('EDITOR', EDITORIAL);
    expect(root.querySelector('header a')!.getAttribute('href')).toBe('/actions/new');
    expect(root.querySelector('bo-dashboard-search input')).not.toBeNull();
    expect(root.querySelector('#accounts-title')).toBeNull();
    expect(root.querySelector('[data-testid=tiles]')!.textContent).toContain('et 1 brouillon');
    await verifyAccessibility(root);
  });

  it('ordinateur : brouillons regroupés et auteurs des dépenses (planche BO-PC-Accueil)', () => {
    const rows = desktopTodo([
      { type: 'DRAFTS', kind: 'ACTION', count: 1, titles: ['Cours de vacances'] },
      { type: 'DRAFTS', kind: 'NEWS', count: 1, titles: ['Rentrée'] },
      {
        type: 'EXPENSES_TO_VALIDATE',
        count: 2,
        amount: 20500,
        titles: ['Personne A', 'Personne B'],
      },
    ]);
    expect(rows.map((row) => row.view.title)).toEqual([
      'Valider 2 dépenses',
      'Publier 2 brouillons',
    ]);
    expect(rows[0].view.detail).toContain('saisis par Personne A et Personne B');
    expect(rows[1].view.detail).toBe('Cours de vacances · Rentrée');
    expect(rows[1].view.target.route).toEqual(['/actions']);
  });

  it('ordinateur : montant des cotisations inconnu, repère [À CONFIRMER]', async () => {
    desktop();
    const root = await create('TREASURER', {
      ...FINANCE,
      tiles: { dues: { collected: null, expected: null } },
    });
    const tiles = root.querySelector('[data-testid=tiles]')!.textContent!;
    expect(tiles).toContain('[À CONFIRMER]');
    expect(tiles).toContain('Montant des cotisations non renseigné');
  });

  it('erreur de chargement : message et bouton « Réessayer »', async () => {
    const root = await create('EDITOR', 'error');
    expect(root.querySelector('[role=alert]')!.textContent).toContain('n’a pas pu être chargé');
    expect(root.querySelector('[role=alert] button')!.textContent).toContain('Réessayer');
  });

  it('accessibilité (axe-core) : aucune violation', async () => {
    const root = await create('ADMIN', EDITORIAL);
    await verifyAccessibility(root);
  });
});
