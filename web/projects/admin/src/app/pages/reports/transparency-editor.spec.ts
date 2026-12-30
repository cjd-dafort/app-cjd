import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { TransparencyEditor as Editor, TransparencyStatus } from './reports.models';
import { transparencyEditor, transparencyStatus } from './reports.testing';
import { TransparencyEditor } from './transparency-editor';

const URL_2025 = '/api/admin/transparency/2025';
const YEARS = [
  { year: 2026, label: '2026-2027', closed: false },
  { year: 2025, label: '2025-2026', closed: true },
];
const base = transparencyEditor();
const published = (partial: Partial<Editor> = {}) =>
  transparencyEditor({ status: transparencyStatus(), ...partial });
const bilingual = {
  computed: { ...base.computed, languages: ['fr', 'ar'] as ('fr' | 'ar')[] },
  missing: [],
};

describe('TransparencyEditor (publier la transparence, SPEC 015.2)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransparencyEditor>;
  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');
  const find = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector);
  const click = async (selector: string) => {
    find(selector)!.click();
    await wait(fixture);
  };
  const type = (selector: string, value: string) => {
    const field = find<HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  };

  async function open(
    wide: boolean,
    editor = transparencyEditor(),
    statuses: TransparencyStatus[] = [],
    years = YEARS,
  ) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [TransparencyEditor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransparencyEditor);
    fixture.componentRef.setInput('year', '2025');
    fixture.detectChanges();
    http.expectOne('/api/admin/reports/years').flush(years);
    http.expectOne('/api/admin/transparency').flush(statuses);
    http.expectOne(URL_2025).flush(editor);
    await wait(fixture);
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  for (const wide of [false, true]) {
    const format = wide ? 'ordinateur' : 'téléphone';

    it(`US1-1, ${format} : exercice, version en ligne et tout ce qui sera publié`, async () => {
      await open(wide, published());
      expect(find('#transparency-state')!.textContent).toContain(
        wide
          ? 'Version en ligne : 15 septembre 2026'
          : 'Version en ligne : publiée le 15 septembre 2026',
      );
      expect(text()).toContain('Seul un exercice clôturé peut être publié.');
      expect(text()).toMatch(/100\s000 MRU/);
      expect(text()).toMatch(/80\s000 MRU/);
      expect(text()).toContain('80 %');
      expect(find('#transparency-phrase')!.textContent).toMatch(/20\s000 MRU restent disponibles/);
      expect(text()).toContain('12 dons de particuliers, sans nom.');
      await verifyAccessibility(root());
    });

    it(`US1-3 à US1-5, ${format} : rien n’est publié avant la confirmation`, async () => {
      await open(wide, published(bilingual));
      await click('#transparency-publish');
      http.expectNone(`${URL_2025}/publish`);
      expect(text()).toContain('Publier le bilan 2025-2026 ?');
      expect(text()).toContain(
        'Il remplace la version du 15 septembre 2026, en français et en arabe',
      );
      expect(text()).toContain('inscrite au journal');
      expect(find('#transparency-french-only')).toBeNull();
      await verifyAccessibility(root());

      await click('#transparency-confirm-cancel');
      expect(text()).not.toContain('Il remplace la version');
      http.expectNone(`${URL_2025}/publish`);

      await click('#transparency-publish');
      const button = find('#transparency-confirm-publish')!;
      button.click();
      button.click();
      const publish = http.expectOne(`${URL_2025}/publish`);
      expect(publish.request.body).toEqual({ version: 0, figuresToken: 'token-1' });
      publish.flush(published(bilingual));
      await wait(fixture);
      http.expectOne('/api/admin/transparency').flush([transparencyStatus()]);
      await wait(fixture);
      const done = 'Bilan 2025-2026 publié en français et en arabe';
      if (wide) {
        expect(TestBed.inject(UndoToast).message()).toBe(done);
        expect(find('#transparency-message')!.textContent).toContain('Publié aujourd’hui.');
      } else {
        expect(find('#transparency-message')!.textContent).toContain(done);
      }
    });
  }

  it('US1-2 : un exercice en cours se consulte mais ne se publie pas', async () => {
    await open(true, transparencyEditor({ status: { ...base.status, closed: false } }));
    expect(find<HTMLButtonElement>('#transparency-publish')!.disabled).toBe(true);
    expect(text()).toContain('publiez-le après le 31 août');
  });

  it('US1-2 : aucun exercice clôturé, l’écran le dit', async () => {
    await open(true, transparencyEditor({ status: { ...base.status, closed: false } }), [], []);
    expect(text()).toContain('Aucun exercice n’est encore clôturé.');
  });

  it('US1-2 : changer d’exercice enregistre d’abord la saisie, puis change d’adresse', async () => {
    await open(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    type('#transparency-result', 'restent pour la rentrée {suivant}.');
    const select = find<HTMLSelectElement>('#transparency-year')!;
    select.value = '2026';
    select.dispatchEvent(new Event('change'));
    http.expectOne({ method: 'PUT', url: URL_2025 }).flush(transparencyEditor());
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/reports/transparency', '2026']);
  });

  it('exercice plus récent en ligne : la confirmation dit que le site ne changera pas', async () => {
    await open(true, transparencyEditor(), [transparencyStatus({ year: 2026 })]);
    await click('#transparency-publish');
    expect(find('#transparency-newer')!.textContent).toContain('2026-2027');
    // Le site ne change pas : ni « le site affichera », ni « la section arabe sera masquée ».
    expect(find('#transparency-french-only')).toBeNull();
    expect(text()).not.toContain('Le site affichera');
  });

  it('US1-6 : arabe incomplet, la confirmation dit que seul le français change', async () => {
    await open(true);
    await click('#transparency-publish');
    expect(find('#transparency-french-only')!.textContent).toContain('seul le site français');
  });

  it('US1-7 : chiffres modifiés entre-temps, rien n’est publié et les nouveaux s’affichent', async () => {
    await open(true);
    await click('#transparency-publish');
    await click('#transparency-confirm-publish');
    http
      .expectOne(`${URL_2025}/publish`)
      .flush({ code: 'FIGURES_CHANGED' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    http.expectOne(URL_2025).flush(
      transparencyEditor({
        figuresToken: 'token-2',
        computed: { ...base.computed, income: { ...base.computed.income, total: 123456 } },
      }),
    );
    await wait(fixture);
    expect(text()).toMatch(/123\s456 MRU/);
    expect(find('[role="alert"]')!.textContent).toContain('Rien n’est publié');
    expect(find('#transparency-confirm')).toBeNull();
    expect(find('#transparency-reload')).toBeNull();
  });

  it('US1-8 : la saisie est enregistrée avant la confirmation ; en cas d’échec, elle ne s’ouvre pas', async () => {
    await open(true);
    type('#transparency-result', 'restent pour {suivant}.');
    await wait(fixture);
    expect(find('#transparency-phrase')!.textContent).toContain('restent pour 2026-2027.');
    await click('#transparency-publish');
    http
      .expectOne({ method: 'PUT', url: URL_2025 })
      .error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await wait(fixture);
    expect(find('#transparency-confirm')).toBeNull();
    expect(text()).toContain('Connexion perdue');
    expect(find<HTMLTextAreaElement>('#transparency-result')!.value).toBe(
      'restent pour {suivant}.',
    );

    await click('#transparency-publish');
    const put = http.expectOne({ method: 'PUT', url: URL_2025 });
    expect(put.request.body.texts.fr.remaining).toBe('restent pour {suivant}.');
    put.flush(
      transparencyEditor({ figuresToken: 'token-3', draft: { ...put.request.body, version: 1 } }),
    );
    await wait(fixture);
    await click('#transparency-confirm-publish');
    const publish = http.expectOne(`${URL_2025}/publish`);
    expect(publish.request.body).toEqual({ version: 1, figuresToken: 'token-3' });
    publish.flush({ code: 'STALE' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    await click('#transparency-reload');
    http.expectOne(URL_2025).flush(transparencyEditor());
    await wait(fixture);
    expect(find('#transparency-reload')).toBeNull();
  });

  it('exercice vide (422) : la raison de l’API s’affiche', async () => {
    await open(true);
    await click('#transparency-publish');
    await click('#transparency-confirm-publish');
    http
      .expectOne(`${URL_2025}/publish`)
      .flush(
        { detail: 'Cet exercice n’a aucune opération.', code: 'EMPTY_YEAR' },
        { status: 422, statusText: 'Unprocessable' },
      );
    await wait(fixture);
    expect(find('[role="alert"]')!.textContent).toContain('aucune opération');
  });

  it('textes français incomplets : champs nommés, volet des textes ouvert, pas de confirmation', async () => {
    await open(
      true,
      transparencyEditor({
        computed: { ...base.computed, fr: { ...base.computed.fr, intro: '' }, languages: [] },
      }),
    );
    await click('#transparency-publish');
    expect(find('[role="alert"]')!.textContent).toContain('introduction');
    expect(find('#transparency-fr-intro')).not.toBeNull();
    expect(find('#transparency-confirm')).toBeNull();
  });

  it('résultat nul ou négatif : la phrase prévue, sans montant', async () => {
    await open(true, transparencyEditor({ computed: { ...base.computed, remaining: -500 } }));
    expect(find('#transparency-phrase')!.textContent!.trim()).toBe(
      'Aucun montant ne reste disponible.',
    );
  });

  for (const wide of [false, true]) {
    it(`US2-1 et US2-2, ${wide ? 'ordinateur' : 'téléphone'} : bailleurs cochés par défaut, décocher retire`, async () => {
      await open(wide);
      const boxes = [...root().querySelectorAll<HTMLInputElement>('[data-funder]')];
      expect(boxes.map((b) => b.checked)).toEqual([true, true]);
      boxes[1].click();
      await wait(fixture);
      if (wide) {
        expect(find('#transparency-thanks')!.textContent).toContain('Merci à AJDD');
      }
      await click('#transparency-save');
      const put = http.expectOne({ method: 'PUT', url: URL_2025 });
      expect(put.request.body.hiddenFunders).toEqual(['UDDS']);
      put.flush(transparencyEditor({ draft: { ...put.request.body, version: 1 } }));
      await wait(fixture);
      expect(text()).toContain('Rien n’est encore publié');
      expect(find('#transparency-save')).toBeNull();
    });
  }

  it('US2-3 et US2-4 : aucun bailleur, publication possible, rappel sur les dons', async () => {
    await open(true, transparencyEditor({ candidateFunders: [] }));
    expect(find('#transparency-no-funder')).not.toBeNull();
    expect(text()).toContain('Le montant d’un don ne l’est jamais');
    expect(find<HTMLButtonElement>('#transparency-publish')!.disabled).toBe(false);
  });

  it('US3-1, ordinateur : postes, part pour les élèves et textes dans les volets', async () => {
    await open(true);
    await click('#transparency-open-expenses');
    await verifyAccessibility(root());
    const group1 = root().querySelectorAll('[data-group]')[0];
    [...group1.querySelectorAll('label')]
      .find((l) => l.textContent!.includes('Communication'))!
      .querySelector('input')!
      .click();
    find('[data-direct="c7"]')!.click();
    await click('#transparency-add-group');
    expect(root().querySelectorAll('[data-group]')).toHaveLength(3);
    await click('#transparency-open-texts');
    expect(find('#transparency-name-warning')!.textContent).toContain('aucun nom de membre');
    expect(text()).toContain('[À CONFIRMER]');
    type('#transparency-ar-intro', 'مقدمة');
    await wait(fixture);
    await verifyAccessibility(root());
    await click('#transparency-save');
    const put = http.expectOne({ method: 'PUT', url: URL_2025 });
    const body = put.request.body;
    expect(body.expenseGroups[0].categoryIds).toEqual(['c6', 'c9']);
    expect(body.expenseGroups[1].categoryIds).toEqual(['c11']);
    expect(body.expenseGroups).toHaveLength(3);
    expect(body.directCategoryIds).toEqual(['c6', 'c7']);
    expect(body.texts.ar.intro).toBe('مقدمة');
    put.flush(transparencyEditor({ draft: { ...body, version: 1 } }));
    await wait(fixture);
  });

  it('US3-1, téléphone : les réglages s’ouvrent dans des volets', async () => {
    await open(false);
    expect(find('[data-group]')).toBeNull();
    await click('#transparency-open-expenses');
    expect(root().querySelectorAll('[data-group]')).toHaveLength(2);
    await click('#transparency-open-texts');
    expect(find('[data-group]')).toBeNull();
    expect(find('#transparency-ar-intro')).not.toBeNull();
    await verifyAccessibility(root());
  });

  it('US3-2 : l’aperçu ouvre l’adresse renvoyée par l’API', async () => {
    await open(true);
    const opened = vi.fn();
    vi.stubGlobal('open', opened);
    await click('#transparency-preview');
    http.expectOne(`${URL_2025}/preview`).flush({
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

  it('US3-3 : dépublier demande une confirmation', async () => {
    await open(true, published());
    await click('#transparency-unpublish');
    http.expectNone(`${URL_2025}/unpublish`);
    await click('#transparency-confirm-unpublish');
    const unpublish = http.expectOne(`${URL_2025}/unpublish`);
    expect(unpublish.request.body).toEqual({ version: 0 });
    unpublish.flush(transparencyEditor());
    await wait(fixture);
    http.expectOne('/api/admin/transparency').flush([]);
    await wait(fixture);
    expect(text()).toContain('Bilan retiré du site');
    expect(find('#transparency-unpublish')).toBeNull();
  });

  for (const wide of [false, true]) {
    it(`réseau coupé pendant la publication, ${wide ? 'ordinateur' : 'téléphone'} : « Retour » attend la réponse, un message le dit`, async () => {
      await open(wide);
      await click('#transparency-publish');
      await click('#transparency-confirm-publish');
      expect(text()).toContain('Publication en cours…');
      await click('#transparency-confirm-cancel');
      expect(find('#transparency-confirm-publish')).not.toBeNull();
      http
        .expectOne(`${URL_2025}/publish`)
        .error(new ProgressEvent('error'), { status: 0, statusText: '' });
      await wait(fixture);
      expect(text()).toContain('Connexion perdue');
      expect(find('#transparency-confirm-publish')).toBeNull();
    });
  }

  it('US3-3 : dépublier ne dépend pas de la saisie en cours et la garde à l’écran', async () => {
    await open(true, published());
    type('#transparency-result', 'restent pour la suite.');
    await click('#transparency-unpublish');
    await click('#transparency-confirm-unpublish');
    http.expectNone({ method: 'PUT', url: URL_2025 });
    http.expectOne(`${URL_2025}/unpublish`).flush(transparencyEditor());
    await wait(fixture);
    http.expectOne('/api/admin/transparency').flush([]);
    await wait(fixture);
    expect(find<HTMLTextAreaElement>('#transparency-result')!.value).toBe('restent pour la suite.');
    // Toujours à enregistrer.
    await click('#transparency-publish');
    expect(http.expectOne({ method: 'PUT', url: URL_2025 }).request.body.texts.fr).toEqual(
      expect.objectContaining({ remaining: 'restent pour la suite.' }),
    );
  });

  it('US1-2 : un échec tardif d’un exercice quitté laisse l’exercice affiché', async () => {
    await open(true);
    fixture.componentRef.setInput('year', '2024');
    fixture.detectChanges();
    const late = http.expectOne('/api/admin/transparency/2024');
    fixture.componentRef.setInput('year', '2025');
    fixture.detectChanges();
    http.expectOne(URL_2025).flush(transparencyEditor());
    await wait(fixture);
    late.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await wait(fixture);
    expect(find('#transparency-phrase')).not.toBeNull();
    expect(text()).not.toContain('Connexion perdue');
  });

  it('FR-001 : un ou deux dons, l’écran dit qu’ils sont comptés avec « Autre »', async () => {
    await open(true, transparencyEditor({ donationsGrouped: true }));
    expect(text()).toContain('Moins de trois dons : ils sont comptés avec « Autre »');
    expect(text()).not.toContain('de particuliers, sans nom.');
  });

  it('téléphone : la note dit ce que « Republier » remplace, et en quelles langues', async () => {
    await open(false, published());
    expect(find('#transparency-republish')!.textContent).toContain(
      'par les chiffres actuels, en français.',
    );
  });

  it('US1-2 : un exercice qui ne se charge pas ne garde pas les chiffres du précédent', async () => {
    await open(true);
    fixture.componentRef.setInput('year', '2024');
    fixture.detectChanges();
    http
      .expectOne('/api/admin/transparency/2024')
      .error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await wait(fixture);
    expect(find('#transparency-phrase')).toBeNull();
    expect(find<HTMLButtonElement>('#transparency-publish')!.disabled).toBe(true);
    await click('#transparency-reload');
    http.expectOne('/api/admin/transparency/2024').flush(transparencyEditor());
    await wait(fixture);
    expect(find('#transparency-phrase')).not.toBeNull();
  });

  it('FR-001 : rappel sur les personnes dès l’ouverture', async () => {
    await open(true);
    expect(text()).toContain('décochez tout bailleur qui serait une personne');
    expect(text()).toContain('N’y écrivez aucun nom de membre ni de donateur');
  });
});
