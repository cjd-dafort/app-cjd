import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { currentFiscalYear } from './dues.models';
import { dueScale } from './dues.testing';
import { ScalePage } from './scale-page';

describe('ScalePage (barème par catégorie)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ScalePage>;
  const year = currentFiscalYear();
  const url = `/api/admin/dues/scales/${year}`;

  /** Ouvre l'écran sans répondre à la demande du barème : le chargement reste en cours. */
  async function start() {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    await TestBed.configureTestingModule({
      imports: [ScalePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ScalePage);
    fixture.detectChanges();
    await wait(fixture);
  }

  async function open(scale = dueScale()) {
    await start();
    http.expectOne(url).flush(scale);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const field = (id: string) => root().querySelector<HTMLInputElement>(`#${id}`)!;

  async function fill(id: string, value: string) {
    field(id).value = value;
    field(id).dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  async function submit(form: string) {
    root()
      .querySelector(form)!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await wait(fixture);
  }

  afterEach(() => http.verify());

  it('montre l’exercice, la périodicité, un montant par catégorie et les repères', async () => {
    await open();
    expect(field('scale-year').value).toBe(String(year));
    expect(root().querySelector('#scale-period')!.textContent).toContain('Mensuelle');
    expect(field('scale-STUDENT').value).toBe('200');
    expect(field('scale-BOARD').value).toBe('');
    expect(root().querySelector('#scale-BOARD-hint')!.textContent).toContain('[À CONFIRMER]');
    expect(root().querySelector('#scale-STUDENT-hint')).toBeNull();
    expect(root().textContent).toContain('Les mois déjà dus ou payés');
    await verifyAccessibility(root());
  }, 20_000);

  it('enregistre les montants saisis avec la version lue', async () => {
    await open();
    await fill('scale-BOARD', '1 000');
    await fill('scale-graceDays', '15');
    await submit('#scale-form');
    const request = http.expectOne({ method: 'PUT', url });
    expect(request.request.body).toEqual({
      graceDays: 15,
      amounts: { STUDENT: 200, ACTIVE_MEMBER: 5000, BOARD: 1000 },
      version: 3,
    });
    request.flush(dueScale({ version: 4 }));
    await wait(fixture);
    expect(root().querySelector('[role=status]')!.textContent).toContain(
      'Barème enregistré pour les périodes à venir.',
    );
  });

  it('refuse un montant invalide, un montant vidé et un délai hors limites', async () => {
    await open();
    await fill('scale-STUDENT', '');
    await fill('scale-BOARD', '12,5');
    await fill('scale-graceDays', '31');
    await submit('#scale-form');
    expect(root().querySelector('#scale-STUDENT-error')!.textContent).toContain('vidé');
    expect(root().querySelector('#scale-BOARD-error')!.textContent).toContain('nombre entier');
    expect(root().querySelector('#scale-graceDays-error')!.textContent).toContain('0 et 30');
  });

  it('refuse un premier barème sans aucun montant et ne propose pas de correction', async () => {
    await open(
      dueScale({
        version: null,
        amounts: { STUDENT: null, ACTIVE_MEMBER: null, BOARD: null, SUPPORTER: null },
      }),
    );
    expect(root().querySelector('#scale-correct')).toBeNull();
    await submit('#scale-form');
    expect(root().querySelector('#scale-STUDENT-error')!.textContent).toContain('au moins une');
  });

  it('corrige une erreur après l’aperçu, avec un motif obligatoire', async () => {
    await open();
    field('scale-correct').click();
    await wait(fixture);
    // Seules les catégories déjà fixées se corrigent.
    expect(root().querySelectorAll('#correction-category option').length).toBe(3);
    await submit('#correction-dialog form');
    expect(root().querySelector('#correction-reason-error')!.textContent).toContain('motif');

    const category = root().querySelector<HTMLSelectElement>('#correction-category')!;
    category.value = 'ACTIVE_MEMBER';
    category.dispatchEvent(new Event('change'));
    await fill('correction-amount', '500');
    await fill('correction-reason', 'Un zéro de trop');
    await submit('#correction-dialog form');
    const preview = http.expectOne((r) => r.url === `${url}/correction` && r.method === 'GET');
    expect(preview.request.params.toString()).toBe('category=ACTIVE_MEMBER&amount=500');
    preview.flush({ members: 2, months: 22, keptMonths: 2, version: 3 });
    await wait(fixture);
    expect(root().querySelector('#correction-preview')!.textContent).toContain('22 mois');
    await verifyAccessibility(root());

    // Changer le montant annule l'aperçu : la confirmation porte toujours sur ce qui est affiché.
    await fill('correction-amount', '600');
    expect(root().querySelector('#correction-preview')).toBeNull();
    await submit('#correction-dialog form');
    http
      .expectOne((r) => r.url === `${url}/correction` && r.method === 'GET')
      .flush({ members: 2, months: 22, keptMonths: 2, version: 3 });
    await wait(fixture);
    await submit('#correction-dialog form');
    const request = http.expectOne({ method: 'POST', url: `${url}/correction` });
    expect(request.request.body).toEqual({
      category: 'ACTIVE_MEMBER',
      amount: 600,
      reason: 'Un zéro de trop',
      version: 3,
    });
    request.flush(dueScale({ version: 4, amounts: { ...dueScale().amounts, ACTIVE_MEMBER: 600 } }));
    await wait(fixture);
    expect(field('scale-ACTIVE_MEMBER').value).toBe('600');
    expect(root().textContent).toContain('Montant corrigé.');
  }, 20_000);

  it('affiche le refus quand le barème a changé entre-temps', async () => {
    await open();
    await submit('#scale-form');
    http
      .expectOne({ method: 'PUT', url })
      .flush({ detail: 'Rechargez-la.' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    expect(root().querySelector('[role=alert]')!.textContent).toContain('Rechargez-la.');
  });

  it('sur ordinateur : cotisants, attendu et effet recalculés avant l’enregistrement (014.2)', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open();
    const member = (id: string, category: string, dueStatus = 'LATE') => ({
      id,
      status: 'ACTIVE',
      category,
      dueStatus,
    });
    http
      .expectOne((r) => r.url === '/api/admin/members')
      .flush([
        member('a', 'STUDENT'),
        member('b', 'STUDENT'),
        member('c', 'STUDENT', 'EXEMPT'),
        member('d', 'ACTIVE_MEMBER'),
      ]);
    await wait(fixture);
    const effect = () => root().querySelector('#scale-effect')!.textContent!.replace(/\s+/g, ' ');
    const save = () => root().querySelector<HTMLButtonElement>('#scale-save')!;
    expect(effect()).toContain('pour 3 cotisants');
    expect(effect()).toMatch(/5.400 MRU/);
    expect(effect()).toContain('Le membre exempté n’est pas compté.');
    expect(save().disabled).toBe(true);

    await fill('scale-STUDENT', '100');
    expect(effect()).toMatch(/5.200 MRU/);
    expect(save().disabled).toBe(false);
    root().querySelector<HTMLButtonElement>('#scale-reset')!.click();
    await wait(fixture);
    expect(field('scale-STUDENT').value).toBe('200');
    expect(save().disabled).toBe(true);
    await verifyAccessibility(root());
    vi.unstubAllGlobals();
  }, 20_000);

  describe('sur connexion lente (SPEC 029)', () => {
    const FIELDS = ['STUDENT', 'ACTIVE_MEMBER', 'BOARD', 'SUPPORTER', 'graceDays'];
    const readOnly = () => FIELDS.map((name) => field(`scale-${name}`).readOnly);
    const all = (value: boolean) => FIELDS.map(() => value);
    const status = () => root().querySelector('[role=status]')!.textContent!.trim();

    it('n’accepte aucune saisie avant l’arrivée des montants, et le dit (US1.1, US1.2)', async () => {
      await start();
      expect(readOnly()).toEqual(all(true));
      await vi.waitFor(() => expect(status()).toBe('Chargement du barème…'));
      await verifyAccessibility(root());
      http.expectOne(url).flush(dueScale());
      await wait(fixture);
      expect(readOnly()).toEqual(all(false));
      expect(status()).toBe('');
      await fill('scale-STUDENT', '210');
      expect(field('scale-STUDENT').value).toBe('210');
    }, 20_000);

    it('n’accepte aucune saisie pendant l’enregistrement, sans déplacer le focus (US1.3)', async () => {
      await open();
      document.body.appendChild(root());
      await fill('scale-STUDENT', '210');
      field('scale-STUDENT').focus();
      await submit('#scale-form');
      expect(readOnly()).toEqual(all(true));
      expect(document.activeElement?.id).toBe('scale-STUDENT');
      http.expectOne({ method: 'PUT', url }).flush(dueScale({ version: 4 }));
      await wait(fixture);
      expect(readOnly()).toEqual(all(false));
      expect(document.activeElement?.id).toBe('scale-STUDENT');
    });

    it('garde la saisie, de nouveau modifiable, après un refus (US1.4)', async () => {
      await open();
      await fill('scale-STUDENT', '210');
      await submit('#scale-form');
      http
        .expectOne({ method: 'PUT', url })
        .flush({ detail: 'Refusé.' }, { status: 500, statusText: 'Error' });
      await wait(fixture);
      expect(field('scale-STUDENT').value).toBe('210');
      expect(readOnly()).toEqual(all(false));
    });

    it('reste non modifiable si le chargement échoue (US1.5)', async () => {
      await start();
      http.expectOne(url).flush({}, { status: 500, statusText: 'Error' });
      await wait(fixture);
      expect(root().querySelector('[role=alert]')!.textContent!.trim()).not.toBe('');
      expect(status()).toBe('');
      expect(readOnly()).toEqual(all(true));
      expect(root().querySelector<HTMLButtonElement>('#scale-save')!.disabled).toBe(true);
    });

    it('ignore les montants d’une demande abandonnée, même revenue au premier exercice (FR-004)', async () => {
      await start();
      const first = http.expectOne(url);
      const select = root().querySelector<HTMLSelectElement>('#scale-year')!;
      for (const value of [year - 1, year]) {
        select.value = String(value);
        select.dispatchEvent(new Event('change'));
        await wait(fixture);
      }
      http
        .expectOne(`/api/admin/dues/scales/${year - 1}`)
        .flush(dueScale({ fiscalYear: year - 1 }));
      first.flush(dueScale());
      await wait(fixture);
      expect(readOnly()).toEqual(all(true));
      expect(field('scale-STUDENT').value).toBe('');
      http.expectOne(url).flush(dueScale());
      await wait(fixture);
      expect(readOnly()).toEqual(all(false));
      expect(field('scale-STUDENT').value).toBe('200');
    });

    it('ignore l’erreur d’un exercice abandonné', async () => {
      await start();
      const abandoned = http.expectOne(url);
      const select = root().querySelector<HTMLSelectElement>('#scale-year')!;
      select.value = String(year - 1);
      select.dispatchEvent(new Event('change'));
      await wait(fixture);
      abandoned.flush({}, { status: 500, statusText: 'Error' });
      await wait(fixture);
      expect(root().querySelector('[role=alert]')!.textContent!.trim()).toBe('');
      await vi.waitFor(() => expect(status()).toBe('Chargement du barème…'));
      http
        .expectOne(`/api/admin/dues/scales/${year - 1}`)
        .flush(dueScale({ fiscalYear: year - 1 }));
      await wait(fixture);
      expect(field('scale-STUDENT').value).toBe('200');
    });
  });
});
