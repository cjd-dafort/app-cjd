import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { transparencyEditor, transparencyStatus } from './reports.testing';
import { TransparencyEditor } from './transparency-editor';

describe('TransparencyEditor (préparation de la synthèse publique)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransparencyEditor>;
  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');
  const click = async (selector: string) => {
    (root().querySelector(selector) as HTMLElement).click();
    await wait(fixture);
  };

  function screen(wide: boolean) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  }

  async function open(wide: boolean, editor = transparencyEditor()) {
    screen(wide);
    await TestBed.configureTestingModule({
      imports: [TransparencyEditor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransparencyEditor);
    fixture.componentRef.setInput('year', '2025');
    fixture.detectChanges();
    http.expectOne('/api/admin/transparency/2025').flush(editor);
    await wait(fixture);
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('téléphone (390 px) : onglets Réglages / Textes / Aperçu, une partie à la fois', async () => {
    await open(false);
    expect(root().querySelectorAll('[role="tab"]')).toHaveLength(3);
    expect(root().querySelector('#transparency-panel-settings')).not.toBeNull();
    expect(root().querySelector('#transparency-panel-texts')).toBeNull();
    await click('#transparency-tab-texts');
    expect(root().querySelector('#transparency-panel-texts')).not.toBeNull();
    expect(root().querySelector('#transparency-panel-settings')).toBeNull();
    await click('#transparency-tab-preview');
    expect(root().querySelector('#transparency-direct')!.textContent).toContain('80 %');
    expect(text()).toContain('[À CONFIRMER]');
    expect(text()).toContain('Texte arabe : introduction');
    await verifyAccessibility(root());
  });

  it('ordinateur (1440 px) : tout visible, aperçu à droite, rappel sur les noms', async () => {
    await open(true);
    expect(root().querySelector('[role="tablist"]')).toBeNull();
    for (const id of ['settings', 'texts', 'preview']) {
      expect(root().querySelector(`#transparency-panel-${id}`)).not.toBeNull();
    }
    expect(root().querySelector('#transparency-name-warning')!.textContent).toContain(
      'aucun nom de membre ni de donateur particulier',
    );
    expect(root().querySelectorAll('[data-group]')).toHaveLength(2);
    expect((root().querySelector('#transparency-fr-intro') as HTMLTextAreaElement).value).toContain(
      '{exercice}',
    );
    expect(root().querySelector('#transparency-unpublish')).toBeNull();
    await verifyAccessibility(root());
  });

  it('enregistre groupes, catégories, part directe, bailleur retiré et textes', async () => {
    await open(true);
    // La catégorie « Communication » passe au premier groupe : elle quitte le second.
    const group1 = root().querySelectorAll('[data-group]')[0];
    const communication = [...group1.querySelectorAll('label')].find((l) =>
      l.textContent!.includes('Communication'),
    )!;
    communication.querySelector('input')!.click();
    (root().querySelector('[data-direct="c7"]') as HTMLInputElement).click();
    await click('[data-funder="UDDS"]');
    expect(root().querySelector('[data-funder="UDDS"]')!.textContent).toContain('Rétablir');
    const ar = root().querySelector('#transparency-ar-intro') as HTMLTextAreaElement;
    ar.value = 'مقدمة';
    ar.dispatchEvent(new Event('input'));
    await click('#transparency-add-group');
    expect(root().querySelectorAll('[data-group]')).toHaveLength(3);
    await click('#transparency-save');
    const put = http.expectOne('/api/admin/transparency/2025');
    expect(put.request.method).toBe('PUT');
    const body = put.request.body;
    expect(body.version).toBe(0);
    expect(body.expenseGroups[0].categoryIds).toEqual(['c6', 'c9']);
    expect(body.expenseGroups[1].categoryIds).toEqual(['c11']);
    expect(body.expenseGroups).toHaveLength(3);
    expect(body.directCategoryIds).toEqual(['c6', 'c7']);
    expect(body.hiddenFunders).toEqual(['UDDS']);
    expect(body.texts.ar.intro).toBe('مقدمة');
    put.flush(transparencyEditor({ draft: { ...body, version: 1 } }));
    await wait(fixture);
    expect(text()).toContain('Synthèse enregistrée.');
  });

  it('publie (en enregistrant d’abord une saisie en cours) puis dépublie', async () => {
    await open(true);
    const fr = root().querySelector('#transparency-fr-intro') as HTMLTextAreaElement;
    fr.value = 'Bilan de l’exercice {exercice}.';
    fr.dispatchEvent(new Event('input'));
    await click('#transparency-publish');
    const editor = transparencyEditor();
    http
      .expectOne('/api/admin/transparency/2025')
      .flush({ ...editor, draft: { ...editor.draft, version: 1 } });
    await wait(fixture);
    const publish = http.expectOne('/api/admin/transparency/2025/publish');
    expect(publish.request.body).toEqual({ version: 1 });
    publish.flush({
      ...editor,
      status: transparencyStatus({ languages: ['fr'] }),
      draft: { ...editor.draft, version: 2 },
    });
    await wait(fixture);
    expect(text()).toContain('Synthèse publiée en français');
    expect(root().querySelector('#transparency-publish')!.textContent).toContain('Republier');
    await click('#transparency-unpublish');
    const unpublish = http.expectOne('/api/admin/transparency/2025/unpublish');
    expect(unpublish.request.body).toEqual({ version: 2 });
    unpublish.flush(editor);
    await wait(fixture);
    expect(text()).toContain('Synthèse retirée du site');
  });

  it('exercice vide (422) : message de l’API ; conflit (409) : propose de recharger', async () => {
    await open(true);
    await click('#transparency-publish');
    http
      .expectOne('/api/admin/transparency/2025/publish')
      .flush(
        {
          detail: 'Cet exercice n’a aucune opération : il n’y a rien à publier.',
          code: 'EMPTY_YEAR',
        },
        { status: 422, statusText: 'Unprocessable' },
      );
    await wait(fixture);
    expect(root().querySelector('[role="alert"]')!.textContent).toContain('rien à publier');
    await click('#transparency-save');
    http
      .expectOne('/api/admin/transparency/2025')
      .flush({ code: 'STALE' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    await click('#transparency-reload');
    http.expectOne('/api/admin/transparency/2025').flush(transparencyEditor());
    await wait(fixture);
    expect(root().querySelector('#transparency-reload')).toBeNull();
  });

  it('aperçu sur le site : ouvre l’adresse renvoyée par l’API', async () => {
    await open(true);
    const opened = vi.fn();
    vi.stubGlobal('open', opened);
    await click('#transparency-preview');
    http
      .expectOne('/api/admin/transparency/2025/preview')
      .flush({
        token: 't',
        expiresAt: '2026-12-11T10:10:00Z',
        url: 'https://site/fr/transparence?preview=t',
      });
    await wait(fixture);
    expect(opened).toHaveBeenCalledWith(
      'https://site/fr/transparence?preview=t',
      '_blank',
      'noopener',
    );
  });
});
