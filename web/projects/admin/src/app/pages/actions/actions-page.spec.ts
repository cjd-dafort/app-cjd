import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { ActionsPage } from './actions-page';
import { ActionList, ActionListItem } from './actions.models';
import { ActionsService } from './actions.service';

async function wait(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

function simulateScreen(wide: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    media: '(min-width: 64rem)',
    addEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function item(id: string, title: string, remains: Partial<ActionListItem> = {}): ActionListItem {
  return {
    id,
    title,
    schoolYear: 2025,
    position: 0,
    featured: false,
    status: 'PUBLISHED',
    arIncomplete: false,
    thumbnail: null,
    updatedBy: 'Salou Camara',
    updatedAt: '2026-10-10T18:40:00Z',
    ...remains,
  };
}

const LIST: ActionList = {
  schoolYears: [
    { start: 2025, label: '2025-2026' },
    { start: 2024, label: '2024-2025' },
  ],
  currentSchoolYear: 2025,
  canDelete: true,
  actions: [
    item('a', 'Soutien au bac', { position: 1 }),
    item('b', 'Journée d’orientation', { position: 0, arIncomplete: true }),
    item('c', 'Cours de vacances', { position: 2, status: 'DRAFT' }),
    item('d', 'Recensement', { schoolYear: 2024 }),
  ],
};

describe('ActionsPage (liste des actions)', () => {
  let http: HttpTestingController;

  async function open(wide = false, list: ActionList = LIST) {
    simulateScreen(wide);
    await TestBed.configureTestingModule({
      imports: [ActionsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ActionsPage);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/actions').flush(list);
    await wait(fixture);
    return fixture;
  }

  /** Quatre années scolaires, dont l'année en cours (2027) sans aucune action. */
  const MANY_YEARS: ActionList = {
    schoolYears: [
      { start: 2027, label: '2027-2028' },
      { start: 2026, label: '2026-2027' },
      { start: 2025, label: '2025-2026' },
      { start: 2024, label: '2024-2025' },
    ],
    currentSchoolYear: 2027,
    canDelete: false,
    actions: [
      item('p', 'Action 2026', { schoolYear: 2026 }),
      item('q', 'Action 2025', { schoolYear: 2025 }),
      item('r', 'Action 2024', { schoolYear: 2024 }),
    ],
  };

  const root = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
  const titles = (f: ComponentFixture<unknown>) =>
    Array.from(root(f).querySelectorAll('[data-title]')).map((e) => e.textContent!.trim());

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('groupe par année avec compteur, dans l’ordre (US6.1)', async () => {
    const f = await open();
    expect(root(f).querySelector('#actions-year-2025')!.textContent).toContain('2025-2026 · 3');
    expect(root(f).querySelector('#actions-year-2024')!.textContent).toContain('2024-2025 · 1');
    expect(titles(f)).toEqual(['Journée d’orientation', 'Soutien au bac', 'Cours de vacances']);
    expect(root(f).textContent).toContain('AR incomplet');
  });

  it('filtre par statut et recherche (US6.2)', async () => {
    const f = await open();
    const select = root(f).querySelector('#actions-status') as HTMLSelectElement;
    select.value = 'DRAFT';
    select.dispatchEvent(new Event('change'));
    await wait(f);
    expect(titles(f)).toEqual(['Cours de vacances']);
    select.value = 'ALL';
    select.dispatchEvent(new Event('change'));
    const search = root(f).querySelector('#actions-search') as HTMLInputElement;
    search.value = 'bac';
    search.dispatchEvent(new Event('input'));
    await wait(f);
    expect(titles(f)).toEqual(['Soutien au bac']);
  });

  it('« Descendre » enregistre le nouvel ordre de l’année (US2.3)', async () => {
    const f = await open();
    (root(f).querySelector('#action-b-down') as HTMLButtonElement).click();
    await wait(f);
    const req = http.expectOne({ method: 'PUT', url: '/api/admin/actions/order' });
    expect(req.request.body).toEqual({ schoolYear: 2025, ids: ['a', 'b', 'c'] });
    req.flush(null);
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);
    expect(root(f).querySelector('#actions-announcement')!.textContent).toContain(
      'position 2 sur 3',
    );
  });

  // --- SPEC 006.1 : liste des actions sur mobile ----------------------------------------------------------------

  it('US1-1 : ouvre l’année en cours avec photo, titre, statut et alerte AR', async () => {
    const f = await open(false, {
      ...LIST,
      actions: [
        item('a', 'Soutien au bac', { thumbnail: '/media/a.jpg' }),
        item('b', 'Journée d’orientation', { position: 1, arIncomplete: true }),
        item('c', 'Cours de vacances', { position: 2, status: 'DRAFT' }),
        item('d', 'Recensement', { schoolYear: 2024 }),
      ],
    });
    expect(root(f).querySelector('#actions-year-2025')!.getAttribute('aria-selected')).toBe('true');
    expect(root(f).querySelector('#actions-year-2024')!.getAttribute('aria-selected')).toBe(
      'false',
    );
    expect(titles(f)).toEqual(['Soutien au bac', 'Journée d’orientation', 'Cours de vacances']);
    const row = (id: string) => root(f).querySelector(`#action-${id}`) as HTMLElement;
    expect(row('a').querySelector('img')!.getAttribute('src')).toBe('/media/a.jpg');
    expect(row('b').querySelector('img')).toBeNull();
    expect(row('b').querySelector('[data-thumb-empty]')).not.toBeNull();
    expect(row('a').textContent).toContain('Publié');
    expect(row('c').textContent).toContain('Brouillon');
    expect(row('b').textContent).toContain('AR incomplet');
    expect(row('a').textContent).not.toContain('AR incomplet');
  });

  it('FR-008 : le nom accessible d’une ligne donne le titre, le statut et l’alerte AR', async () => {
    const f = await open();
    const link = root(f).querySelector('#action-b') as HTMLElement;
    const name = link.textContent!.replace(/\s+/g, ' ');
    expect(name).toContain('Journée d’orientation');
    expect(name).toContain('Publié');
    expect(name).toContain('AR incomplet');
    // Le chevron, purement décoratif, est caché aux lecteurs d'écran.
    const chevron = link.querySelector('[data-chevron]') as HTMLElement;
    expect(chevron).not.toBeNull();
    expect(chevron.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('chaque ligne garde la ligne « modifié par » et un titre à direction automatique (titre arabe)', async () => {
    const f = await open();
    const link = root(f).querySelector('#action-a') as HTMLElement;
    expect(link.textContent).toContain('Salou Camara ·');
    const title = link.querySelector('[data-title]') as HTMLElement;
    expect(title.getAttribute('dir')).toBe('auto');
    expect(title.className).toContain('text-start');
  });

  it('US1-2 : l’année en cours est proposée et choisie même sans action, avec « · 0 »', async () => {
    const f = await open(false, MANY_YEARS);
    expect(root(f).querySelector('#actions-year-2027')!.textContent).toContain('2027-2028 · 0');
    expect(root(f).querySelector('#actions-year-2026')!.textContent).toContain('2026-2027 · 1');
    expect(root(f).querySelector('#actions-year-2027')!.getAttribute('aria-selected')).toBe('true');
    expect(root(f).querySelector('#actions-empty')!.textContent).toContain(
      'Aucune action pour cette année.',
    );
  });

  it('US1-2 : le compteur d’une année compte toutes les actions, brouillons compris, filtre ou non', async () => {
    const f = await open();
    expect(root(f).querySelector('#actions-year-2025')!.textContent).toContain('2025-2026 · 3');
    const select = root(f).querySelector('#actions-status') as HTMLSelectElement;
    select.value = 'DRAFT';
    select.dispatchEvent(new Event('change'));
    await wait(f);
    expect(titles(f)).toEqual(['Cours de vacances']);
    expect(root(f).querySelector('#actions-year-2025')!.textContent).toContain('2025-2026 · 3');
  });

  it('US1-3 : choisir une année n’affiche que ses actions, la mise en avant d’abord', async () => {
    const f = await open(false, {
      ...LIST,
      actions: [
        item('a', 'Soutien au bac', { position: 0 }),
        item('b', 'Journée d’orientation', { position: 1, featured: true }),
        item('c', 'Cours de vacances', { position: 2, status: 'PUBLISHED_MODIFIED' }),
        item('d', 'Recensement', { schoolYear: 2024 }),
      ],
    });
    expect(titles(f)).toEqual(['Journée d’orientation', 'Soutien au bac', 'Cours de vacances']);
    expect(root(f).querySelector('#action-b')!.textContent).toContain('Mise en avant');
    // US1-7
    expect(root(f).querySelector('#action-c')!.textContent).toContain('Modifications non publiées');
    (root(f).querySelector('#actions-year-2024') as HTMLButtonElement).click();
    await wait(f);
    expect(titles(f)).toEqual(['Recensement']);
    expect(root(f).querySelector('#actions-year-2024')!.getAttribute('aria-selected')).toBe('true');
  });

  it('US1-6 : l’année choisie est conservée quand la liste est rechargée', async () => {
    const f = await open();
    (root(f).querySelector('#actions-year-2024') as HTMLButtonElement).click();
    await wait(f);
    f.componentInstance.editing.set(true);
    f.componentInstance.editing.set(false);
    TestBed.inject(ActionsService).notifyChange();
    await wait(f);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(f);
    expect(root(f).querySelector('#actions-year-2024')!.getAttribute('aria-selected')).toBe('true');
    expect(titles(f)).toEqual(['Recensement']);
  });

  it('cas limite : une erreur de chargement n’affiche aucune ligne, et revenir relance le chargement', async () => {
    simulateScreen(false);
    await TestBed.configureTestingModule({
      imports: [ActionsPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const first = TestBed.createComponent(ActionsPage);
    first.detectChanges();
    await wait(first);
    http
      .expectOne('/api/admin/actions')
      .flush({ detail: 'Service indisponible' }, { status: 500, statusText: 'Error' });
    await wait(first);
    expect(root(first).querySelector('[role="alert"]')!.textContent!.trim()).not.toBe('');
    expect(root(first).querySelectorAll('[data-title]').length).toBe(0);
    // Retour sur l'onglet : une nouvelle page relance le chargement.
    const second = TestBed.createComponent(ActionsPage);
    second.detectChanges();
    await wait(second);
    http.expectOne('/api/admin/actions').flush(LIST);
    await wait(second);
    expect(titles(second).length).toBe(3);
  });

  it('l’aide sous la carte annonce l’ordre seulement quand il peut être changé', async () => {
    const f = await open();
    const hint = () => root(f).querySelector('#actions-hint')!.textContent!.replace(/\s+/g, ' ');
    expect(hint()).toContain('Le site affiche les actions publiées de l’année choisie.');
    expect(hint()).toContain('Touchez une action pour la modifier');
    expect(hint()).toContain('les flèches pour changer son ordre');
    const search = root(f).querySelector('#actions-search') as HTMLInputElement;
    search.value = 'bac';
    search.dispatchEvent(new Event('input'));
    await wait(f);
    expect(hint()).toContain('Touchez une action pour la modifier');
    expect(hint()).not.toContain('flèches');
  });

  it('le sélecteur d’année garde deux colonnes au plus : les suivantes passent à la ligne', async () => {
    const f = await open(false, MANY_YEARS);
    const tablist = root(f).querySelector('[role="tablist"]') as HTMLElement;
    expect(tablist.style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))');
  });

  it('le bouton « Nouvelle » a le même libellé et une zone de 44 px sur mobile et ordinateur', async () => {
    for (const wide of [false, true]) {
      TestBed.resetTestingModule();
      const f = await open(wide);
      const button = root(f).querySelector('#button-new-action') as HTMLElement;
      expect(button.textContent!.trim()).toBe('Nouvelle');
      expect(button.className).toContain('min-h-11');
      http.verify();
    }
  });

  // --- US2 : même liste sur ordinateur -------------------------------------------------------------------------------

  it('US2 : sur ordinateur, liste et éditeur coexistent, sans chevron ni aide mobile', async () => {
    const f = await open(true);
    expect(root(f).querySelector('#actions-panel')).not.toBeNull();
    expect(root(f).querySelector('#actions-choose')).not.toBeNull();
    expect(root(f).querySelector('#actions-hint')!.className).toContain('lg:hidden');
    expect(root(f).querySelector('[data-chevron]')!.closest('.lg\\:hidden')).not.toBeNull();
    expect(root(f).textContent).toContain('Glissez les actions ou utilisez les flèches');
    expect(root(f).querySelector('#actions-year-2025')!.textContent).toContain('2025-2026 · 3');
    expect(titles(f)).toEqual(['Journée d’orientation', 'Soutien au bac', 'Cours de vacances']);
  });

  it('est accessible, au téléphone et sur ordinateur', async () => {
    await verifyAccessibility(root(await open()));
  });
});
