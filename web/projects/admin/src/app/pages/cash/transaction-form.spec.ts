import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { TransactionForm } from './transaction-form';
import { CATEGORIES, detail, overview, wait } from './cash.testing';

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal('matchMedia', () => ({
    matches,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe('TransactionForm (saisie d’une opération)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransactionForm>;

  async function open(inputs: { type?: string; id?: string; wide?: boolean } = {}) {
    stubMatchMedia(inputs.wide ?? false);
    await TestBed.configureTestingModule({
      imports: [TransactionForm],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionForm);
    if (inputs.type) {
      fixture.componentRef.setInput('type', inputs.type);
    }
    if (inputs.id) {
      fixture.componentRef.setInput('id', inputs.id);
    }
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    http.expectOne('/api/admin/cashbook/categories').flush(CATEGORIES);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;
  const type = (selector: string, value: string) => {
    const input = q<HTMLInputElement>(selector);
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const category = (value: string) => {
    const select = q<HTMLSelectElement>('#transaction-category');
    select.value = value;
    select.dispatchEvent(new Event('change'));
  };
  const submit = async () => {
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await wait(fixture);
  };

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('recette : montant, compte, catégorie et libellé, envoyés tels quels (US2)', async () => {
    await open({ type: 'INCOME' });
    expect(q('#transaction-title').textContent).toContain('Nouvelle recette');
    // « Cotisation » n'est pas proposée : elle est saisie par les cotisations.
    expect(root().querySelector('#transaction-category option[value="c2"]')).toBeNull();
    type('#transaction-amount', '2000');
    q<HTMLButtonElement>('#account-a2').click();
    category('c1');
    type('#transaction-label', 'Don pour les cours (essai)');
    await submit();

    const call = http.expectOne({ method: 'POST', url: '/api/admin/cashbook/transactions' });
    expect(call.request.body).toMatchObject({
      type: 'INCOME',
      amount: 2000,
      accountId: 'a2',
      categoryId: 'c1',
      label: 'Don pour les cours (essai)',
      receiptId: null,
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    call.flush(detail({ id: 't9', type: 'INCOME', status: 'VALIDATED' }));
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/cash', 't9'], { state: { saved: 'RECORDED' } });
  });

  it('refuse un montant décimal ou nul et place le focus sur le champ', async () => {
    await open({ type: 'INCOME' });
    type('#transaction-amount', '12,5');
    await submit();
    await new Promise((r) => setTimeout(r, 10));
    expect(root().textContent).toContain(
      'Le montant doit être un nombre entier de MRU supérieur à 0',
    );
    expect(q('#transaction-amount').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement?.id).toBe('transaction-amount');
  });

  it('dépense : « Payé à » et justificatif obligatoires (US3)', async () => {
    await open({ type: 'EXPENSE' });
    type('#transaction-amount', '1500');
    q<HTMLButtonElement>('#account-a1').click();
    category('c3');
    type('#transaction-label', 'Cahiers (essai)');
    await submit();
    expect(root().textContent).toContain('Indiquez à qui la dépense a été payée');
    expect(root().textContent).toContain('Joignez un justificatif');
    expect(q<HTMLInputElement>('#receipt-file').hasAttribute('capture')).toBe(false);
    expect(q<HTMLInputElement>('#receipt-file').accept).toBe(
      'image/jpeg,image/png,image/webp,application/pdf',
    );
  });

  it('le justificatif part dès qu’il est choisi ; un échec garde la saisie et propose « Réessayer »', async () => {
    await open({ type: 'EXPENSE' });
    type('#transaction-amount', '1500');
    const input = q<HTMLInputElement>('#receipt-file');
    const file = new File(['%PDF-1.4'], 'facture.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/receipts')
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    await wait(fixture);
    expect(q('#receipt-failure').textContent).toContain('Connexion perdue');
    expect(q<HTMLInputElement>('#transaction-amount').value).toBe('1500');

    Object.defineProperty(input, 'files', { value: [], configurable: true });
    q<HTMLButtonElement>('#receipt-retry').click();
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/receipts')
      .flush({ id: 'r1', contentType: 'application/pdf', size: 2048 });
    await wait(fixture);
    expect(q('#receipt-name').textContent).toContain('facture.pdf');
    // « Voir » ouvre la visionneuse sans perdre la saisie en cours (SPEC 013.2, SC-005)
    q<HTMLButtonElement>('#receipt-view').click();
    await wait(fixture);
    expect(q('#receipt-viewer')).toBeTruthy();
    q<HTMLButtonElement>('#receipt-viewer-close').click();
    await new Promise((r) => setTimeout(r, 30));
    await wait(fixture);
    expect(root().querySelector('#receipt-viewer')).toBeNull();
    expect(q<HTMLInputElement>('#transaction-amount').value).toBe('1500');
    q<HTMLButtonElement>('#receipt-remove').click();
    await wait(fixture);
    expect(q('#receipt-add')).toBeTruthy();
  });

  it('transfert : « Depuis » et « Vers », deux comptes différents et un libellé (013.5)', async () => {
    await open({ type: 'TRANSFER' });
    expect(root().querySelector('#transaction-category')).toBeNull();
    q<HTMLButtonElement>('#account-a1').click();
    await wait(fixture);
    q<HTMLButtonElement>('#target-a1').click();
    type('#transaction-amount', '10000');
    await submit();
    expect(root().textContent).toContain('Choisissez deux comptes différents');
    q<HTMLButtonElement>('#target-a2').click();
    type('#transaction-fee', '100');
    await submit();
    expect(root().textContent).toContain('Saisissez un libellé');
    type('#transaction-label', 'Retrait (essai)');
    await submit();
    const call = http.expectOne('/api/admin/cashbook/transactions');
    expect(call.request.body).toMatchObject({
      type: 'TRANSFER',
      accountId: 'a1',
      targetAccountId: 'a2',
      categoryId: null,
      fee: 100,
    });
    call.flush(
      {
        warnings: [{ code: 'DUPLICATE', message: 'Une opération identique existe déjà.' }],
      },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(fixture);
    expect(q('#warnings').textContent).toContain('identique');
    q<HTMLButtonElement>('#warnings-confirm').click();
    await wait(fixture);
    const confirmed = http.expectOne('/api/admin/cashbook/transactions');
    expect(confirmed.request.body.confirmedWarnings).toEqual(['DUPLICATE']);
    confirmed.flush(detail({ id: 't3', type: 'TRANSFER' }));
    await wait(fixture);
  });

  it('modification par l’auteur d’une dépense refusée : formulaire prérempli, envoi en PUT (US7)', async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionForm],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionForm);
    fixture.componentRef.setInput('id', 't1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    http.expectOne('/api/admin/cashbook/categories').flush(CATEGORIES);
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/t1')
      .flush(detail({ status: 'REJECTED', canEdit: true, canDecide: false, version: 2 }));
    await wait(fixture);
    expect(q('#transaction-title').textContent).toContain('Modifier la dépense');
    expect(q<HTMLInputElement>('#transaction-amount').value.replace(/\s/g, ' ')).toBe('8 500');
    type('#transaction-amount', '8000');
    await submit();
    const call = http.expectOne({ method: 'PUT', url: '/api/admin/cashbook/transactions/t1' });
    expect(call.request.body).toMatchObject({ amount: 8000, receiptId: 'r1', version: 2 });
    call.flush(detail());
    await wait(fixture);
  });

  it('modification d’une dépense enregistrée : son montant, déjà retiré, reste disponible', async () => {
    await open({ id: 't1', wide: true });
    http.expectOne('/api/admin/cashbook/transactions/t1').flush(
      detail({
        status: 'VALIDATED',
        canEdit: true,
        canDecide: false,
        accountId: 'a1',
        version: 1,
      }),
    );
    await wait(fixture);
    type('#transaction-amount', '9000');
    await wait(fixture);
    // 18 400 sur le compte, 8 500 déjà retirés : après modification, 18 400 + 8 500 − 9 000.
    expect(q('#account-effect').textContent!.replace(/\s/g, ' ')).toContain('17 900');
  });

  it('une erreur par champ de l’API s’affiche sous le champ', async () => {
    await open({ type: 'INCOME' });
    type('#transaction-amount', '100');
    q<HTMLButtonElement>('#account-a1').click();
    category('c1');
    type('#transaction-label', 'Don (essai)');
    await submit();
    http
      .expectOne('/api/admin/cashbook/transactions')
      .flush(
        { errors: [{ field: 'date', message: 'La date ne peut pas être dans le futur' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    await wait(fixture);
    expect(q('#transaction-date-error').textContent).toContain('dans le futur');
    expect(new HttpErrorResponse({ status: 400 })).toBeTruthy();
  });

  it('sur ordinateur : page entière, fil d’Ariane et actions dans l’en-tête (FR-017)', async () => {
    await open({ type: 'EXPENSE', wide: true });
    expect(root().querySelector('#transaction-close')).toBeNull();
    expect(q('nav[aria-label="Fil d’Ariane"]').textContent).toContain('Nouvelle dépense');
    const save = q<HTMLButtonElement>('#transaction-submit');
    expect(save.closest('header')).toBeTruthy();
    expect(save.getAttribute('form')).toBe('transaction-form');
    expect(save.textContent).toContain('Enregistrer la dépense');
    expect(q('#transaction-cancel').getAttribute('href')).toBe('/cash');
    expect(q('#receipt-label').textContent).toContain('Obligatoire');
    expect(root().querySelectorAll('#transaction-submit')).toHaveLength(1);
  });

  it('sur ordinateur : un fichier déposé part comme un fichier choisi ; un autre format est refusé', async () => {
    await open({ type: 'EXPENSE', wide: true });
    const zone = q('#receipt-drop');
    expect(zone.textContent).toContain('Glissez une image ou un PDF ici');
    const drop = (file: File) => {
      const event = new Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: { files: [file] } });
      zone.dispatchEvent(event);
    };
    drop(new File(['texte'], 'notes.txt', { type: 'text/plain' }));
    await wait(fixture);
    expect(q('#receipt-error').textContent).toContain('Choisissez une image ou un PDF');
    drop(new File(['%PDF-1.4'], 'facture.pdf', { type: 'application/pdf' }));
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/receipts')
      .flush({ id: 'r1', contentType: 'application/pdf', size: 2048 });
    await wait(fixture);
    expect(q('#receipt-name').textContent).toContain('facture.pdf');
    expect(q('#receipt-retake').textContent).toContain('Remplacer');
    expect(root().querySelector('#receipt-error')).toBeNull();
  });

  it('sur ordinateur : « Effet sur le compte » suit le compte et le montant', async () => {
    await open({ type: 'EXPENSE', wide: true });
    const effect = () => q('#account-effect').textContent!.replace(/\s/g, ' ');
    expect(effect()).toContain('Choisissez le compte et le montant');
    // Lu avec le champ montant (pas d'annonce à chaque frappe).
    expect(q('#transaction-amount').getAttribute('aria-describedby')).toContain(
      'account-effect-text',
    );
    type('#transaction-amount', '1500');
    q<HTMLButtonElement>('#account-a1').click();
    await wait(fixture);
    expect(effect()).toContain('Espèces aujourd’hui');
    expect(effect()).toContain('18 400');
    expect(effect()).toContain('16 900');
    expect(effect()).not.toContain('doit valider cette dépense');
    type('#transaction-amount', '5001');
    await wait(fixture);
    expect(effect()).toContain('Au-dessus de 5 000 MRU');
    type('#transaction-amount', '1500');
    q<HTMLButtonElement>('#type-INCOME').click();
    await wait(fixture);
    expect(effect()).toContain('19 900');
    // Transfert : le compte de départ baisse du montant.
    q<HTMLButtonElement>('#type-TRANSFER').click();
    await wait(fixture);
    expect(effect()).toContain('16 900');
  });

  it('solde insuffisant : la raison est dite et rien n’est envoyé (013.7)', async () => {
    await open({ type: 'EXPENSE', wide: true });
    type('#transaction-amount', '999999');
    q<HTMLButtonElement>('#account-a1').click();
    await wait(fixture);
    expect(q('#transaction-blocker').textContent).toContain('Solde insuffisant');
    expect(q('#account-effect').textContent).toContain('Le solde du compte deviendrait négatif.');
    await submit();
    expect(root().textContent).toContain('Solde insuffisant');
  });

  it('« Enregistrer et saisir une autre » garde le type et vide la saisie (013.7)', async () => {
    await open({ type: 'INCOME', wide: true });
    type('#transaction-amount', '200');
    q<HTMLButtonElement>('#account-a1').click();
    category('c1');
    type('#transaction-label', 'Don (essai)');
    q<HTMLButtonElement>('#transaction-another').click();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions').flush(detail({ status: 'VALIDATED' }));
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    await wait(fixture);
    expect(root().textContent).toContain('Enregistrée, saisissez la suivante');
    expect(q<HTMLInputElement>('#transaction-amount').value).toBe('');
    expect(q('#transaction-title').textContent).toContain('Nouvelle recette');
  });

  it('est accessible (axe), au téléphone et sur ordinateur', async () => {
    await open({ type: 'EXPENSE' });
    await verifyAccessibility(root());
    TestBed.resetTestingModule();
    await open({ type: 'EXPENSE', wide: true });
    type('#transaction-amount', '1500');
    q<HTMLButtonElement>('#account-a1').click();
    await wait(fixture);
    await verifyAccessibility(root());
  });

  const toggle = async (selector: string) => {
    q<HTMLInputElement>(selector).click();
    await wait(fixture);
  };

  it('don : les deux choix sont désactivés au départ, s’excluent et masquent « Donateur » (013.4)', async () => {
    await open({ type: 'INCOME' });
    expect(root().querySelector('#donor-anonymous')).toBeNull();
    category('c1');
    await wait(fixture);
    const anonymous = () => q<HTMLInputElement>('#donor-anonymous');
    const named = () => q<HTMLInputElement>('#donor-public');
    expect([anonymous().checked, named().checked]).toEqual([false, false]);
    await toggle('#donor-anonymous');
    expect(root().querySelector('#transaction-payee')).toBeNull();
    await toggle('#donor-public');
    expect([anonymous().checked, named().checked]).toEqual([false, true]);
    expect(root().querySelector('#transaction-payee')).not.toBeNull();
    await verifyAccessibility(root());
  });

  it('don cité : bloqué sans nom, puis envoyé avec l’accord (013.4)', async () => {
    await open({ type: 'INCOME' });
    type('#transaction-amount', '10000');
    q<HTMLButtonElement>('#account-a2').click();
    category('c1');
    type('#transaction-label', 'Don (essai)');
    await wait(fixture);
    await toggle('#donor-public');
    expect(q('#transaction-blocker').textContent).toContain('Indiquez le nom du donateur');
    expect(q('#transaction-submit').getAttribute('aria-disabled')).toBe('true');
    type('#transaction-payee', 'Donateur (essai)');
    await submit();
    const call = http.expectOne({ method: 'POST', url: '/api/admin/cashbook/transactions' });
    expect(call.request.body).toMatchObject({
      payee: 'Donateur (essai)',
      donorNamePublic: true,
      donorAnonymous: false,
    });
    call.flush(detail({ id: 't9', type: 'INCOME', status: 'VALIDATED' }));
    await wait(fixture);
  });

  it('recette au téléphone : effet sur le compte et « saisir une autre », choix remis à zéro (013.4)', async () => {
    await open({ type: 'INCOME' });
    type('#transaction-amount', '500');
    q<HTMLButtonElement>('#account-a1').click();
    category('c1');
    type('#transaction-label', 'Don (essai)');
    await wait(fixture);
    await toggle('#donor-anonymous');
    expect(q('#account-effect').textContent).toContain('après');
    q<HTMLButtonElement>('#transaction-another').click();
    await wait(fixture);
    const call = http.expectOne({ method: 'POST', url: '/api/admin/cashbook/transactions' });
    expect(call.request.body).toMatchObject({ donorAnonymous: true, payee: null });
    call.flush(detail({ id: 't9', type: 'INCOME', status: 'VALIDATED' }));
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/accounts').flush(overview());
    await wait(fixture);
    expect(root().textContent).toContain('Enregistrée, saisissez la suivante');
    expect(q('#transaction-title').textContent).toContain('Nouvelle recette');
    expect(root().querySelector('#donor-anonymous')).toBeNull();
  });

  it('recette : rien ne part tant que le justificatif est en cours d’envoi (013.4)', async () => {
    await open({ type: 'INCOME' });
    type('#transaction-amount', '500');
    q<HTMLButtonElement>('#account-a1').click();
    category('c1');
    type('#transaction-label', 'Don (essai)');
    const input = q<HTMLInputElement>('#receipt-file');
    const file = new File(['%PDF-1.4'], 'recu.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await wait(fixture);
    q<HTMLButtonElement>('#transaction-another').click();
    await wait(fixture);
    expect(root().textContent).toContain('Attendez la fin de l’envoi du justificatif');
    http.expectNone('/api/admin/cashbook/transactions');
    http.expectOne('/api/admin/cashbook/receipts').flush({
      id: 'r1',
      contentType: 'application/pdf',
      size: 8,
    });
    await wait(fixture);
  });

  it('recette commencée : protégée tant qu’elle n’est pas enregistrée (011.3)', async () => {
    await open({ type: 'INCOME' });
    const component = fixture.componentInstance;
    expect(component.hasUnsavedChanges()).toBe(false);
    type('#transaction-amount', '500');
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('changer de type garde le montant et la date ; sans montant ni libellé, la raison est dite (013.4, US1)', async () => {
    await open({ type: 'INCOME' });
    const blocker = () => q('#transaction-blocker').textContent;
    expect(blocker()).toContain('Indiquez un montant');
    type('#transaction-amount', '500');
    type('#transaction-date', '2026-01-15');
    await wait(fixture);
    expect(blocker()).toContain('Indiquez un libellé');
    q<HTMLButtonElement>('#type-EXPENSE').click();
    await wait(fixture);
    q<HTMLButtonElement>('#type-INCOME').click();
    await wait(fixture);
    expect(q<HTMLInputElement>('#transaction-amount').value).toBe('500');
    expect(q<HTMLInputElement>('#transaction-date').value).toBe('2026-01-15');
  });
});
