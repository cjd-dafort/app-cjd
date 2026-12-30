import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { GrantForm } from './grant-form';
import { Grant } from './reports.models';
import { grant } from './reports.testing';

const OPTIONS = {
  grants: [],
  actions: [{ id: 'a1', label: 'Cours du soir (2025)' }],
  partners: [{ id: 'p1', label: 'Partenaire [essai]' }],
};

describe('GrantForm (subvention, SPEC 015.1 US1)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GrantForm>;
  let navigate: ReturnType<typeof vi.fn>;

  async function open(options: { existing?: Partial<Grant>; wide?: boolean } = {}) {
    vi.stubGlobal('matchMedia', () => ({
      matches: options.wide ?? false,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [GrantForm],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as never;
    fixture = TestBed.createComponent(GrantForm);
    if (options.existing) {
      fixture.componentRef.setInput('id', 'g1');
    }
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/allocations/options').flush(OPTIONS);
    await wait(fixture);
    if (options.existing) {
      http.expectOne('/api/admin/grants/g1').flush(grant(options.existing));
      await wait(fixture);
    }
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');
  const field = (id: string) =>
    root().querySelector<HTMLInputElement & HTMLSelectElement>('#grant-' + id)!;

  function type(id: string, value: string) {
    field(id).value = value;
    field(id).dispatchEvent(new Event(field(id).tagName === 'SELECT' ? 'change' : 'input'));
  }

  const radio = (value: string) =>
    root().querySelector<HTMLInputElement>(`input[type=radio][value=${value}]`)!;

  async function save() {
    field('save').click();
    await wait(fixture);
  }

  async function complete(funder = 'p1') {
    type('funder', funder);
    await wait(fixture);
    type('title', 'Cours [essai]');
    type('amount', '500 000');
    type('start', '2026-09-01');
    type('end', '2027-08-31');
  }

  async function choose(file: File) {
    Object.defineProperty(field('agreement'), 'files', { value: [file], configurable: true });
    field('agreement').dispatchEvent(new Event('change'));
    await wait(fixture);
  }

  const pdf = () => new File(['%PDF-'], 'convention.pdf', { type: 'application/pdf' });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('ordinateur : la future fiche suit la saisie (SPEC 015.5, US1-1)', async () => {
    await open({ wide: true });
    const preview = () => root().querySelector('#grant-preview')!.textContent!.replace(/\s+/g, ' ');
    expect(preview()).toContain('Nouveau bailleur');
    await complete();
    await wait(fixture);
    expect(preview()).toContain('Partenaire [essai]');
    expect(preview()).toContain('Cours [essai]');
    expect(preview()).toMatch(/500\s000 MRU/);
    expect(preview()).toContain('Dépensé0 MRU');
  });

  it('ordinateur : « Enregistrer » est grisé avec sa raison (US1-2)', async () => {
    await open({ wide: true });
    const reason = () =>
      root().querySelector('#grant-save-reason')?.textContent?.trim() || undefined;
    const step = async (id: string, value: string, expected: string | undefined) => {
      type(id, value);
      await wait(fixture);
      expect(reason()).toBe(expected);
      expect((field('save') as unknown as HTMLButtonElement).disabled).toBe(!!expected);
    };
    expect(reason()).toBe('Indiquez un montant');
    await step('amount', '150 000', 'Indiquez un objet');
    await step('title', 'Cours', 'Nommez le bailleur');
    await step('funder', 'OTHER', 'Nommez le bailleur');
    await step('funder-name', 'Mairie [essai]', 'Dates à corriger');
    await step('start', '2027-06-30', 'Dates à corriger');
    await step('end', '2026-09-01', 'Dates à corriger');
    expect(text()).toContain('La date de fin est avant la date de début.');
    await step('end', '2027-07-31', undefined);
  });

  it('ordinateur : statut en trois boutons, champs de la SPEC 015 conservés', async () => {
    await open({ wide: true });
    expect(root().querySelector('#grant-reference')).not.toBeNull();
    expect(radio('GRANTED').checked).toBe(true);
    expect(
      [...root().querySelectorAll('fieldset label')].map((o) => o.textContent!.trim()),
    ).toEqual(['Accordée', 'En cours', 'Clôturée']);
  });

  it('téléphone : ni aperçu ni raison, la liste des statuts reste (non-régression)', async () => {
    await open();
    expect(root().querySelector('#grant-preview, #grant-save-reason')).toBeNull();
    expect(field('status').tagName).toBe('SELECT');
  });

  it('enregistre tous les champs puis ouvre la fiche (US1-1)', async () => {
    await open();
    expect(root().querySelector('h1')!.textContent).toContain('Nouvelle subvention');
    expect(field('status').value).toBe('GRANTED');
    await complete();
    expect(field('title-ar').getAttribute('lang')).toBe('ar');
    expect(field('title-ar').getAttribute('dir')).toBe('rtl');
    type('title-ar', 'دروس');
    type('status', 'ONGOING');
    type('reference', 'CONV-02');
    type('action', 'a1');
    await choose(pdf());
    expect(text()).toContain('convention.pdf');
    await save();

    const call = http.expectOne({ method: 'POST', url: '/api/admin/grants' });
    expect(call.request.body).toEqual({
      funder: 'Partenaire [essai]',
      partnerId: 'p1',
      title: 'Cours [essai]',
      titleAr: 'دروس',
      grantedAmount: 500000,
      startDate: '2026-09-01',
      endDate: '2027-08-31',
      status: 'ONGOING',
      agreementReference: 'CONV-02',
      actionId: 'a1',
    });
    call.flush(grant({ id: 'g9' }));
    await wait(fixture);
    http.expectOne({ method: 'PUT', url: '/api/admin/grants/g9/agreement' }).flush(grant());
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/reports/grants', 'g9']);
  });

  it('« Autre bailleur… » demande son nom (US1-2)', async () => {
    await open();
    expect(field('funder-name')).toBeNull();
    await complete('OTHER');
    await save();
    expect(root().querySelector('#grant-funder-name-error')!.textContent).toContain(
      'Indiquez le nom du bailleur',
    );
    expect(document.activeElement?.id).toBe('grant-funder-name');
    type('funder-name', 'Bailleur libre [essai]');
    await save();
    const call = http.expectOne({ method: 'POST', url: '/api/admin/grants' });
    expect(call.request.body).toMatchObject({
      funder: 'Bailleur libre [essai]',
      partnerId: null,
      titleAr: null,
      status: 'GRANTED',
    });
    call.flush(grant());
    await wait(fixture);
  });

  it('téléphone (390 px) : saisie incomplète refusée, erreurs liées aux champs, saisie conservée (US1-3)', async () => {
    await open();
    type('title-ar', 'دروس');
    type('start', '2027-09-01');
    type('end', '2026-09-01');
    type('amount', '12,5');
    await save();

    for (const id of ['funder', 'title', 'amount', 'end']) {
      expect(field(id).getAttribute('aria-invalid')).toBe('true');
      expect(field(id).getAttribute('aria-describedby')).toContain(`grant-${id}-error`);
      expect(root().querySelector(`#grant-${id}-error`)).not.toBeNull();
    }
    expect(document.activeElement?.id).toBe('grant-funder');
    expect(field('title-ar').value).toBe('دروس');
    expect(field('amount').value).toBe('12,5');
    await verifyAccessibility(root());
  });

  it('affiche sous son champ une erreur de l’API et garde la saisie (US1-3)', async () => {
    await open();
    await complete();
    await save();
    http.expectOne({ method: 'POST', url: '/api/admin/grants' }).flush(
      {
        detail: 'Saisie invalide',
        errors: [{ field: 'titleAr', message: 'L’objet arabe est refusé' }],
      },
      { status: 400, statusText: 'x' },
    );
    await wait(fixture);
    expect(root().querySelector('#grant-title-ar-error')!.textContent).toContain('refusé');
    expect(document.activeElement?.id).toBe('grant-title-ar');
    expect(field('title').value).toBe('Cours [essai]');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ordinateur (1440 px) : modification préremplie et versionnée, retour à la fiche (US1-4)', async () => {
    await open({
      wide: true,
      existing: { partnerId: 'p1', titleAr: 'دروس', status: 'ONGOING', hasAgreement: true },
    });
    expect(root().querySelector('h1')!.textContent).toContain('Modifier la subvention');
    expect(field('funder').value).toBe('p1');
    expect(field('title-ar').value).toBe('دروس');
    expect(field('amount').value.replace(/\s/g, '')).toBe('200000');
    expect(radio('ONGOING').checked).toBe(true);
    expect(root().querySelector('#grant-agreement-open')!.getAttribute('href')).toBe(
      '/api/admin/grants/g1/agreement',
    );
    expect(field('cancel').getAttribute('href')).toBe('/reports/grants/g1');
    // Des opérations sont rattachées : pas de suppression, on clôture avec le statut.
    expect(field('delete')).toBeNull();
    expect(text()).toContain('Clôturez-la avec le champ « Statut »');
    await verifyAccessibility(root());

    radio('CLOSED').click();
    await save();
    const call = http.expectOne({ method: 'PUT', url: '/api/admin/grants/g1' });
    expect(call.request.body).toMatchObject({ status: 'CLOSED', version: 2 });
    call.flush(grant({ status: 'CLOSED', version: 3 }));
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/reports/grants', 'g1']);
  });

  it('garde un partenaire masqué déjà lié et reste enregistrable', async () => {
    await open({
      existing: {
        partnerId: 'masque',
        partnerName: 'Nom actuel [essai]',
        funder: 'Nom enregistré [essai]',
      },
    });
    expect(field('funder').value).toBe('masque');
    expect(field('funder').selectedOptions[0].textContent).toContain(
      'Nom actuel [essai] (partenaire masqué)',
    );
    await save();
    const call = http.expectOne({ method: 'PUT', url: '/api/admin/grants/g1' });
    expect(call.request.body).toMatchObject({
      partnerId: 'masque',
      funder: 'Nom enregistré [essai]',
    });
    call.flush(grant());
    await wait(fixture);
  });

  it('convention non envoyée : la subvention est gardée, réessayer ne crée pas de doublon', async () => {
    await open();
    await complete();
    await choose(pdf());
    await save();
    http
      .expectOne({ method: 'POST', url: '/api/admin/grants' })
      .flush(grant({ id: 'g9', version: 0 }));
    await wait(fixture);
    http
      .expectOne('/api/admin/grants/g9/agreement')
      .flush(null, { status: 503, statusText: 'indisponible' });
    await wait(fixture);
    expect(navigate).not.toHaveBeenCalled();
    expect(text()).toContain('La subvention est enregistrée, mais la convention n’a pas été');
    expect(root().querySelector('h1')!.textContent).toContain('Modifier la subvention');

    await save();
    const retry = http.expectOne({ method: 'PUT', url: '/api/admin/grants/g9' });
    expect(retry.request.body.version).toBe(0);
    retry.flush(grant({ id: 'g9', version: 1 }));
    await wait(fixture);
    http.expectOne('/api/admin/grants/g9/agreement').flush(grant({ id: 'g9' }));
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/reports/grants', 'g9']);
  });

  it('refuse une convention qui n’est pas un PDF ou dépasse 15 Mo', async () => {
    await open();
    await choose(new File(['x'], 'photo.jpg', { type: 'image/jpeg' }));
    expect(root().querySelector('#grant-agreement-error')!.textContent).toContain(
      'La convention doit être un PDF.',
    );
    const heavy = pdf();
    Object.defineProperty(heavy, 'size', { value: 15 * 1024 * 1024 + 1 });
    await choose(heavy);
    expect(root().querySelector('#grant-agreement-error')!.textContent).toContain('15 Mo au plus');
    await choose(pdf());
    expect(root().querySelector('#grant-agreement-error')).toBeNull();
  });

  it('modifiée par une autre personne : « Rechargez », puis relecture', async () => {
    await open({ existing: {} });
    await save();
    http
      .expectOne({ method: 'PUT', url: '/api/admin/grants/g1' })
      .flush(
        { detail: 'Informations modifiées. Rechargez avant d’enregistrer.' },
        { status: 409, statusText: 'x' },
      );
    await wait(fixture);
    expect(text()).toContain('Rechargez avant d’enregistrer.');
    root().querySelector<HTMLButtonElement>('#reload-conflict')!.click();
    await wait(fixture);
    http.expectOne('/api/admin/allocations/options').flush(OPTIONS);
    await wait(fixture);
    http.expectOne('/api/admin/grants/g1').flush(grant({ title: 'Relu [essai]', version: 5 }));
    await wait(fixture);
    expect(field('title').value).toBe('Relu [essai]');
    expect(root().querySelector('#reload-conflict')).toBeNull();
  });

  it('supprime après confirmation une subvention sans opération (FR-013)', async () => {
    await open({ existing: { allocationCount: 0 } });
    field('delete').click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('grant-delete-cancel');
    field('delete-confirm').click();
    await wait(fixture);
    const call = http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/admin/grants/g1');
    expect(call.request.params.get('version')).toBe('2');
    call.flush(null);
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/reports']);
  });
});
