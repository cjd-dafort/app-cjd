import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { detail, wait } from './cash.testing';
import { TransactionDetail as Detail } from './cash.models';
import { TransactionDetail } from './transaction-detail';

const URL = '/api/admin/cashbook/transactions/t1';

const IMPORTED = detail({
  type: 'INCOME',
  status: 'VALIDATED',
  label: 'Cotisation 2025-2026',
  date: '2027-01-02',
  amount: 120,
  signedAmount: 120,
  canDecide: false,
  receipt: null,
  receipts: [],
  imported: true,
  datePending: true,
  canAddReceipt: true,
  otherParts: [],
});

describe('ImportedComplement, dans la fiche d’une opération (SPEC 038, US5)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransactionDetail>;

  async function open(transaction: Detail = IMPORTED, panel = false) {
    vi.stubGlobal('matchMedia', () => ({
      matches: panel,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', transaction.id);
    fixture.componentRef.setInput('panel', panel);
    fixture.detectChanges();
    await wait(fixture);
    await read(transaction);
  }

  async function read(transaction: Detail) {
    http.expectOne({ method: 'GET', url: URL }).flush(transaction);
    await wait(fixture);
    http.match((r) => r.url.startsWith('/api/admin/allocations')).forEach((r) => r.flush([]));
    await wait(fixture);
  }

  const q = <T extends HTMLElement>(selector: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
  const text = (selector: string) => (q(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();

  async function type(value: string) {
    const input = q<HTMLInputElement>('#confirm-date-input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await wait(fixture);
  }
  async function save() {
    q<HTMLButtonElement>('#confirm-date-save')!.click();
    await wait(fixture);
  }
  async function pick() {
    const input = q<HTMLInputElement>('#add-receipt-file')!;
    const file = new File(['x'], 'recu-essai.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await wait(fixture);
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  for (const panel of [false, true]) {
    it(`signale la date provisoire et propose les deux saisies (${panel ? 'fiche PC' : 'téléphone'})`, async () => {
      await open(IMPORTED, panel);
      expect(text('#date-pending')).toBe('Date à confirmer');
      expect(q('#confirm-date')).not.toBeNull();
      expect(q('#add-receipt')).not.toBeNull();
      await verifyAccessibility(fixture.nativeElement);
    });
  }

  it('confirme la date, puis la mention et la saisie disparaissent (US5-2)', async () => {
    await open();
    await type('2026-08-20');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    await save();
    const sent = http.expectOne({ method: 'POST', url: `${URL}/confirm-date` });
    expect(sent.request.body).toEqual({ date: '2026-08-20', version: 0 });
    sent.flush({ ...IMPORTED, date: '2026-08-20', datePending: false, version: 1 });
    await wait(fixture);
    expect(q('#confirm-date')).toBeNull();
    expect(q('#date-pending')).toBeNull();
    // Le justificatif reste à joindre : les deux saisies sont indépendantes.
    expect(q('#add-receipt')).not.toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('refuse une date absente ou future sans interroger l’API (US5-4)', async () => {
    await open();
    await save();
    expect(text('#confirm-date-error')).toBe('Indiquez la date');
    await type('2999-01-01');
    await save();
    expect(text('#confirm-date-error')).toContain('futur');
    expect(q('#confirm-date-input')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('garde la saisie et la raison quand le mois est clôturé (US5-4)', async () => {
    await open();
    await type('2026-08-20');
    await save();
    http
      .expectOne(`${URL}/confirm-date`)
      .flush(
        { code: 'MONTH_CLOSED', detail: 'Le mois de cette date est clôturé.' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(fixture);
    expect(text('#confirm-date-error')).toContain('clôturé');
    expect(q<HTMLInputElement>('#confirm-date-input')!.value).toBe('2026-08-20');
  });

  it('relit l’opération quand la date a déjà été confirmée ailleurs (US5-5)', async () => {
    await open();
    await type('2026-08-20');
    await save();
    http
      .expectOne(`${URL}/confirm-date`)
      .flush(
        { code: 'DATE_NOT_PENDING', detail: 'La date de cette opération ne se modifie pas.' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(fixture);
    await read({ ...IMPORTED, datePending: false, version: 1 });
    expect(q('#confirm-date')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('ne se modifie pas');
  });

  it('joint le fichier seulement après « Joindre » (US5-3)', async () => {
    await open();
    await pick();
    http
      .expectOne('/api/admin/cashbook/receipts')
      .flush({ id: 'r9', contentType: 'application/pdf', size: 10 });
    await wait(fixture);
    expect(text('#add-receipt-name')).toContain('recu-essai.pdf');
    q<HTMLButtonElement>('#add-receipt-save')!.click();
    await wait(fixture);
    const sent = http.expectOne({ method: 'POST', url: `${URL}/receipt` });
    expect(sent.request.body).toEqual({ receiptId: 'r9' });
    const receipt = { id: 'r9', contentType: 'application/pdf', size: 10 };
    sent.flush({ ...IMPORTED, canAddReceipt: false, receipt, receipts: [receipt] });
    await wait(fixture);
    expect(q('#add-receipt')).toBeNull();
    expect(q('#receipt-open')).not.toBeNull();
    expect(q('#confirm-date')).not.toBeNull();
  });

  it('ne prend pas le focus à la date saisie pendant l’envoi du fichier', async () => {
    await open();
    await pick();
    expect(q('#add-receipt-pick')!.getAttribute('aria-disabled')).toBe('true');
    q('#confirm-date-input')!.focus();
    http
      .expectOne('/api/admin/cashbook/receipts')
      .flush({ id: 'r9', contentType: 'application/pdf', size: 10 });
    await wait(fixture);
    await new Promise((done) => setTimeout(done));
    expect(document.activeElement?.id).toBe('confirm-date-input');
  });

  it('accepte un fichier déposé et refuse les autres formats', async () => {
    await open();
    const drop = async (type: string) => {
      const event = new Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'dataTransfer', {
        value: { files: [new File(['x'], 'essai', { type })] },
      });
      q('#add-receipt')!.dispatchEvent(event);
      await wait(fixture);
      expect(event.defaultPrevented).toBe(true);
    };
    await drop('text/plain');
    expect(text('#add-receipt-error')).toBe('Choisissez une image ou un PDF');
    await drop('image/png');
    http
      .expectOne('/api/admin/cashbook/receipts')
      .flush({ id: 'r9', contentType: 'image/jpeg', size: 10 });
    await wait(fixture);
    expect(q('#add-receipt-save')).not.toBeNull();
  });

  it('« Continuer » ramène à la date commencée', async () => {
    await open();
    await type('2026-08-20');
    fixture.componentInstance.requestLeave(() => undefined);
    await wait(fixture);
    fixture.componentInstance.stay();
    await wait(fixture);
    await new Promise((done) => setTimeout(done));
    expect(document.activeElement?.id).toBe('confirm-date-input');
  });

  it('explique un envoi de fichier refusé et laisse recommencer', async () => {
    await open();
    await pick();
    http
      .expectOne('/api/admin/cashbook/receipts')
      .flush({ detail: 'Fichier illisible' }, { status: 400, statusText: 'Bad Request' });
    await wait(fixture);
    expect(text('#add-receipt-error')).toBe('Fichier illisible');
    expect(q('#add-receipt-pick')).not.toBeNull();
  });

  it('nomme les autres parts du versement et mène à celle qui porte le justificatif', async () => {
    const receipt = { id: 'r9', contentType: 'application/pdf', size: 10 };
    await open({
      ...IMPORTED,
      canAddReceipt: false,
      otherParts: [
        { id: 't2', number: 'OP-2026-0008', label: 'Cotisation 2026-2027', amount: 80, receipt },
      ],
    });
    expect(text('#confirm-date-hint')).toContain('« Cotisation 2026-2027 » (80 MRU)');
    expect(q('#receipt-part')!.getAttribute('href')).toBe('/cash/t2');
  });

  it('une opération ordinaire n’offre aucune de ces saisies', async () => {
    await open(detail({ status: 'VALIDATED', canDecide: false }));
    expect(q('bo-imported-complement')).toBeNull();
    expect(q('#date-pending')).toBeNull();
  });
});
