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
  schoolYear: '2026-2027',
  actions: [
    {
      id: 'a1',
      title: 'Journée d’orientation',
      place: 'Dafort',
      date: '2026-07-04',
      status: 'PUBLISHED',
      arabicComplete: false,
      updatedAt: NOW,
      photo: null,
    },
  ],
  recentMessages: [
    {
      id: 'm1',
      name: 'Mariem S.',
      excerpt: 'Les cours sont-ils ouverts ?',
      receivedAt: NOW,
      unread: true,
    },
  ],
};

describe('Tableau de bord (SPEC 011)', () => {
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
    expect(root.querySelector('bo-page-header a')!.getAttribute('href')).toBe('/actions/new');
  });

  it('trésorier : ni raccourcis, ni actions, ni messages', async () => {
    const root = await create('TREASURER', {
      firstName: 'Awa',
      todo: [{ type: 'LATE_DUES', count: 2, titles: [], period: '2026-2027' }],
      activity: [],
    });
    expect(root.querySelector('[data-testid=shortcuts]')).toBeNull();
    expect(root.querySelector('bo-page-header a')).toBeNull();
    expect(root.querySelector('#actions-title')).toBeNull();
    expect(root.querySelector('#messages-title')).toBeNull();
    expect(root.querySelector('[data-testid=todo-LATE_DUES]')!.getAttribute('href')).toBe(
      '/dues?status=LATE',
    );
    expect(root.textContent).toContain('Aucune activité récente');
  });

  it('bureau : actions de l’année et messages récents (FR-002)', async () => {
    const root = await create('ADMIN', EDITORIAL);
    expect(root.querySelector('#actions-title')!.textContent).toContain('Actions 2026-2027');
    expect(root.querySelector('tbody tr')!.textContent).toContain('AR incomplet');
    expect(root.querySelector('#messages-title')).not.toBeNull();
    expect(root.textContent).toContain('Mariem S.');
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
