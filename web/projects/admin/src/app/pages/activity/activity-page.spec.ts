import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { ActivityPage, duration } from './activity-page';
import { CHOICES, ROLE_CHANGE, entry } from './activity.testing';
import { AuditLogEntry } from './activity.models';

const LIST = '/api/admin/audit-log';

describe('Journal d’activité (SPEC 011.1)', () => {
  let fixture: ComponentFixture<ActivityPage>;
  let http: HttpTestingController;
  let root: HTMLElement;

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const pending = (): TestRequest => http.expectOne((r) => r.url === LIST);
  async function reply(items: AuditLogEntry[], total = items.length): Promise<TestRequest> {
    const request = pending();
    request.flush({ items, total, page: 0, size: 50 });
    await settle();
    return request;
  }
  async function create(options: { wide?: boolean; items?: AuditLogEntry[]; total?: number } = {}) {
    vi.stubGlobal('matchMedia', () => ({
      matches: options.wide ?? false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [ActivityPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(ActivityPage);
    http = TestBed.inject(HttpTestingController);
    root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    http.expectOne(`${LIST}/filters`).flush(CHOICES);
    return reply(options.items ?? [entry(), ROLE_CHANGE], options.total);
  }
  async function choose(name: string, value: string): Promise<void> {
    const select = root.querySelector(`[aria-label="${name}"]`) as HTMLSelectElement;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await Promise.resolve();
  }
  const button = (name: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
  const count = () => root.querySelector('[data-testid=activity-count]')!.textContent!.trim();

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('téléphone : groupes par jour, retour vers « Plus », 30 derniers jours demandés', async () => {
    const request = await create();
    expect(root.querySelector('h1')!.textContent).toContain('Journal d’activité');
    expect(root.querySelector('a[aria-label="Retour"]')!.getAttribute('href')).toBe('/more');
    expect(root.querySelector('bo-activity-day-list')).not.toBeNull();
    expect(root.querySelector('table')).toBeNull();
    const { params } = request.request;
    expect(Date.parse(params.get('to')!) - Date.parse(params.get('from')!)).toBe(29 * 86_400_000);
    expect(params.get('page')).toBe('0');
    expect(params.has('userId')).toBe(false);
  });

  it('ordinateur : tableau', async () => {
    await create({ wide: true });
    expect(root.querySelector('table')).not.toBeNull();
    expect(root.querySelector('bo-activity-day-list')).toBeNull();
  });

  it('nombre total et pages ; la lecture reprend en haut de la nouvelle page', async () => {
    await create({ total: 1200 });
    const focus = vi.spyOn(
      root.querySelector<HTMLElement>('[data-testid=activity-count]')!,
      'focus',
    );
    expect(count().replace(/\s/g, ' ')).toBe('1 200 activités');
    expect(root.textContent).toContain('Page 1 sur 24');
    expect(button('Précédent').disabled).toBe(true);
    button('Suivant').click();
    fixture.detectChanges();
    const request = await reply([entry()], 1200);
    expect(request.request.params.get('page')).toBe('1');
    expect(root.textContent).toContain('Page 2 sur 24');
    expect(focus).toHaveBeenCalledOnce();
  });

  it('un filtre ramène à la première page et annonce le nombre', async () => {
    await create({ total: 120 });
    button('Suivant').click();
    fixture.detectChanges();
    await reply([entry()], 120);
    await choose('Personne', 'u2');
    const request = await reply([entry()], 1);
    expect(request.request.params.get('userId')).toBe('u2');
    expect(request.request.params.get('page')).toBe('0');
    expect(count()).toBe('1 activité');
    await choose('Personne', 'AUTOMATIC');
    const automatic = await reply([entry()], 1);
    expect(automatic.request.params.get('automatic')).toBe('true');
    expect(automatic.request.params.has('userId')).toBe(false);
  });

  it('une réponse périmée est ignorée', async () => {
    await create();
    await choose('Domaine', 'CASH');
    const slow = pending();
    await choose('Domaine', 'CONTENT');
    const [fast] = http.match((r) => r.url === LIST);
    fast.flush({ items: [entry({ detail: 'Bonne réponse' })], total: 1, page: 0, size: 50 });
    slow.flush({ items: [entry({ detail: 'Périmée' })], total: 9, page: 0, size: 50 });
    await settle();
    expect(root.textContent).toContain('Bonne réponse');
    expect(root.textContent).not.toContain('Périmée');
    expect(count()).toBe('1 activité');
  });

  it('aucun résultat : message et réinitialisation', async () => {
    await create();
    await choose('Domaine', 'CASH');
    await reply([]);
    expect(root.textContent).toContain('Aucune activité pour ces filtres.');
    expect(count()).toBe('0 activité');
    button('Réinitialiser les filtres').click();
    fixture.detectChanges();
    const request = await reply([entry()]);
    expect(request.request.params.has('domain')).toBe(false);
  });

  it('période inversée : signalée, liste gardée, aucune requête, export indisponible', async () => {
    await create();
    await choose('Période', 'CUSTOM');
    await reply([entry({ detail: 'Toujours là' })]);
    const from = root.querySelector('input[type=date]') as HTMLInputElement;
    from.value = '2999-01-01';
    from.dispatchEvent(new Event('change'));
    await settle();
    http.expectNone((r) => r.url === LIST);
    expect(root.textContent).toContain('La date de début est après la date de fin.');
    expect(root.textContent).toContain('Toujours là');
    expect(button('Exporter').disabled).toBe(true);
  });

  it('échec du chargement : « Réessayer »', async () => {
    await create();
    await choose('Domaine', 'CASH');
    pending().flush(null, { status: 500, statusText: 'x' });
    await settle();
    expect(root.textContent).toContain('Le journal n’a pas pu être chargé.');
    button('Réessayer').click();
    await reply([entry()]);
    expect(root.textContent).not.toContain('Le journal n’a pas pu être chargé.');
  });

  it('choix des filtres en échec : signalé, puis nouvel essai', async () => {
    await create();
    void fixture.componentInstance['loadChoices']();
    http.expectOne(`${LIST}/filters`).flush(null, { status: 500, statusText: 'x' });
    await settle();
    expect(root.textContent).toContain('n’ont pas pu être chargés');
    const focus = vi.spyOn(
      root.querySelector<HTMLElement>('[data-testid=activity-count]')!,
      'focus',
    );
    button('Réessayer').click();
    expect(focus).toHaveBeenCalledOnce();
    http.expectOne(`${LIST}/filters`).flush(CHOICES);
    await settle();
    expect(root.textContent).not.toContain('n’ont pas pu être chargés');
  });

  it('conservation réellement appliquée, accès réservé et sens des valeurs (FR-014)', async () => {
    await create();
    expect(root.querySelector('[data-testid=activity-retention]')!.textContent).toBe(
      'Conservé 24 mois, 10 ans pour les activités financières. Réservé aux administrateurs. ' +
        'Une modification montre l’ancienne et la nouvelle valeur.',
    );
    expect(duration(6)).toBe('6 mois');
    expect(duration(30)).toBe('30 mois');
  });

  it('export : attente indiquée, un seul envoi, filtres conservés', async () => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    await create();
    await choose('Domaine', 'CASH');
    await reply([entry()]);
    button('Exporter').click();
    fixture.detectChanges();
    const busy = button('Export en cours…');
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    expect(count()).toBe('Export en cours…');
    busy.click();
    await Promise.resolve();
    const request = http.expectOne((r) => r.url === `${LIST}/export.csv`);
    expect(request.request.params.get('domain')).toBe('CASH');
    expect(request.request.params.has('page')).toBe(false);
    request.flush(new Blob(['x']));
    await settle();
    expect(click).toHaveBeenCalledOnce();
    expect(button('Exporter').getAttribute('aria-disabled')).toBeNull();
    expect((root.querySelector('[aria-label="Domaine"]') as HTMLSelectElement).value).toBe('CASH');
  });

  it('export en échec : message, puis nouvel essai possible', async () => {
    await create();
    button('Exporter').click();
    await Promise.resolve();
    http
      .expectOne((r) => r.url === `${LIST}/export.csv`)
      .flush(new Blob(), { status: 500, statusText: 'x' });
    await settle();
    expect(root.textContent).toContain('Le journal n’a pas pu être exporté. Réessayez.');
    button('Exporter').click();
    fixture.detectChanges();
    expect(root.textContent).not.toContain('Le journal n’a pas pu être exporté.');
    await Promise.resolve();
    http
      .expectOne((r) => r.url === `${LIST}/export.csv`)
      .flush(new Blob(), { status: 500, statusText: 'x' });
    await settle();
  });

  it('export demandé pendant un chargement : la liste est vide, rien n’est envoyé', async () => {
    await create();
    await choose('Domaine', 'CASH');
    button('Exporter').click();
    await reply([]);
    http.expectNone((r) => r.url === `${LIST}/export.csv`);
    expect(button('Exporter').disabled).toBe(true);
  });

  it('export indisponible quand la liste est vide', async () => {
    await create({ items: [] });
    expect(button('Exporter').disabled).toBe(true);
  });

  it.each([false, true])('accessibilité (axe-core), ordinateur : %s', async (wide) => {
    await create({ wide, total: 120 });
    await verifyAccessibility(root);
  });
});
