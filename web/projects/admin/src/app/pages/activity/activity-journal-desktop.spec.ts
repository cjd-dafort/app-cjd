import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ActivityJournalDesktop, journalQuery } from './activity-journal-desktop';
import { AuditLogEntry } from './activity.models';
import { CHOICES, NOW, ROLE_CHANGE, entry } from './activity.testing';
import { viewOf } from './view-of';

const LIST = '/api/admin/audit-log';

describe('Journal sur ordinateur (SPEC 030, US3)', () => {
  async function create(items: AuditLogEntry[]) {
    await TestBed.configureTestingModule({
      imports: [ActivityJournalDesktop],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(ActivityJournalDesktop);
    const http = TestBed.inject(HttpTestingController);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne(`${LIST}/filters`).flush(CHOICES);
    const loaded = fixture.componentInstance.list.fitted(10);
    const request = http.expectOne((r) => r.url === LIST);
    request.flush({
      items,
      total: items.length,
      page: 0,
      size: 10,
      tabs: { ALL: items.length, FINANCE: 0, CONTENT: 1, ACCOUNTS: 1 },
    });
    await loaded;
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, root, request, component: fixture.componentInstance };
  }

  async function open(fixture: { componentInstance: ActivityJournalDesktop }, id: number) {
    fixture.componentInstance.list.open(String(id));
  }

  it('onglets avec leur nombre, cinq colonnes, tri par date décroissante', async () => {
    const { root, request } = await create([entry(), ROLE_CHANGE]);
    expect(request.request.params.get('sort')).toBe('at');
    expect(request.request.params.get('direction')).toBe('desc');
    const tabs = [...root.querySelectorAll('[role=tab]')].map((t) =>
      t.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(tabs).toEqual([
      'Tout 2',
      'Finances 0',
      'Contenu et messages 1',
      'Comptes et connexions 1',
    ]);
    const headers = [...root.querySelectorAll('thead th')].map((th) => th.textContent!.trim());
    expect(headers).toEqual(['', 'Quand', 'Personne', 'Action', 'Détail', 'Domaine']);
  });

  it('fiche : « Avant », « Après », rien à modifier, « Voir dans Utilisateurs »', async () => {
    const { fixture, root } = await create([ROLE_CHANGE]);
    await open(fixture, ROLE_CHANGE.id);
    fixture.detectChanges();
    const panel = root.querySelector('aside')!.textContent!.replace(/\s+/g, ' ');
    expect(panel).toContain('Avant Éditeur');
    expect(panel).toContain('Après Trésorier');
    expect(panel).toContain('ne peut être ni modifiée ni supprimée');
    expect(root.querySelector('aside a')!.getAttribute('href')).toBe('/settings/users');
    expect(root.querySelector('aside input, aside textarea, aside select')).toBeNull();
  });

  it('une connexion n’a pas de « Voir dans »', async () => {
    const login = entry({ domain: 'LOGIN', domainLabel: 'Connexion' });
    const { fixture, root } = await create([login]);
    await open(fixture, login.id);
    fixture.detectChanges();
    expect(root.querySelector('aside a')).toBeNull();
    expect(viewOf(entry({ contentType: 'NEWS' }))?.route).toBe('/news');
    expect(viewOf(entry({ domain: 'MEMBERS', contentType: 'DUE_PAYMENT' }))?.route).toBe('/dues');
  });

  it('périodes : « Aujourd’hui », sept jours, ou tout le journal', () => {
    const query = (period: string) =>
      journalQuery(
        {
          tab: 'ALL',
          q: '',
          filters: { period },
          sort: 'at',
          direction: 'desc',
          page: 0,
          size: 10,
        },
        NOW,
      );
    expect(query('TODAY')).toMatchObject({ from: '2026-12-14', to: '2026-12-14' });
    expect(query('DAYS_7')).toMatchObject({ from: '2026-12-08', to: '2026-12-14' });
    expect(query('')).toMatchObject({ from: '', to: '' });
  });

  it('barre de sélection : « Exporter la sélection », en Excel (US3, scénario 3)', async () => {
    const first = entry();
    const { component, fixture, root } = await create([first]);
    component.list.select(new Set([String(first.id)]));
    fixture.detectChanges();
    [...root.querySelectorAll('button')]
      .find((b) => b.textContent!.trim() === 'Exporter la sélection')!
      .click();
    const request = TestBed.inject(HttpTestingController).expectOne(`${LIST}/export.xlsx`);
    expect(request.request.body.ids).toEqual([first.id]);
  });

  it('tri refusé au-delà de 10 000 lignes : le motif du serveur est affiché', async () => {
    const { component, fixture, root } = await create([entry()]);
    component.list.sortBy('actor', 'asc');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url === LIST)
      .flush(
        { detail: 'Au-delà de 10 000 lignes, resserrez les filtres.' },
        { status: 422, statusText: 'Unprocessable' },
      );
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.textContent).toContain('resserrez les filtres');
  });

  it('export de la sélection : corps avec les filtres, le tri et les identifiants', async () => {
    const first = entry();
    const { component, fixture, root } = await create([first]);
    component.list.select(new Set([String(first.id)]));
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[data-list-export]')!.click();
    fixture.detectChanges();
    [...root.querySelectorAll('button')].find((b) => b.textContent!.includes('Excel'))!.click();
    const request = TestBed.inject(HttpTestingController).expectOne(`${LIST}/export.xlsx`);
    expect(request.request.body).toEqual({
      filter: { tab: 'ALL' },
      sort: 'at',
      direction: 'desc',
      ids: [first.id],
    });
  });
});
