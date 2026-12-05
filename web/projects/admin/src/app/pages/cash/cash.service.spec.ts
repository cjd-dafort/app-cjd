import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CashService, cashError, fieldErrors, warningsOf } from './cash.service';

describe('CashService', () => {
  let http: HttpTestingController;
  let service: CashService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(CashService);
  });

  afterEach(() => http.verify());

  it('journal : n’envoie que les filtres renseignés', () => {
    void service.journal(
      { from: '2026-10-01', to: '2026-10-31', accountId: null, status: 'PENDING' },
      1,
    );
    const call = http.expectOne((r) => r.url === '/api/admin/cashbook/transactions');
    expect(call.request.params.get('from')).toBe('2026-10-01');
    expect(call.request.params.get('status')).toBe('PENDING');
    expect(call.request.params.has('accountId')).toBe(false);
    expect(call.request.params.get('page')).toBe('1');
    call.flush({});
  });

  it('adresse d’export du filtre courant', () => {
    expect(service.exportAddress({})).toBe('/api/admin/cashbook/transactions/export.csv');
    expect(service.exportAddress({ type: 'EXPENSE' })).toBe(
      '/api/admin/cashbook/transactions/export.csv?type=EXPENSE',
    );
  });

  it('validation, refus et annulation envoient la version et le motif', () => {
    void service.validate('t1', 3, ['NEGATIVE_BALANCE']);
    const validate = http.expectOne({
      method: 'POST',
      url: '/api/admin/cashbook/transactions/t1/validate',
    });
    expect(validate.request.body).toEqual({ version: 3, confirmedWarnings: ['NEGATIVE_BALANCE'] });
    validate.flush({});
    void service.reject('t1', 3, 'Quantité manquante');
    const reject = http.expectOne('/api/admin/cashbook/transactions/t1/reject');
    expect(reject.request.body).toEqual({ version: 3, reason: 'Quantité manquante' });
    reject.flush({});
    void service.cancel('t1', 4, 'Doublon');
    http.expectOne('/api/admin/cashbook/transactions/t1/cancel').flush({});
  });

  it('envoie le justificatif en multipart avec sa progression', async () => {
    const progress: number[] = [];
    const sent = service.uploadReceipt(new Blob(['x']), 'recu.jpg', (p) => progress.push(p));
    const call = http.expectOne({ method: 'POST', url: '/api/admin/cashbook/receipts' });
    expect(call.request.body instanceof FormData).toBe(true);
    expect((call.request.body as FormData).get('file')).toBeTruthy();
    call.event({ type: 1, loaded: 50, total: 100 });
    call.flush({ id: 'r1', contentType: 'image/jpeg', size: 1 });
    expect(await sent).toEqual({ id: 'r1', contentType: 'image/jpeg', size: 1 });
    expect(progress).toContain(50);
  });

  it('lit les avertissements, les erreurs par champ et les messages', () => {
    const warning = new HttpErrorResponse({
      status: 409,
      error: { warnings: [{ code: 'DUPLICATE', message: 'Une opération identique existe déjà.' }] },
    });
    expect(warningsOf(warning)?.[0].code).toBe('DUPLICATE');
    expect(
      warningsOf(new HttpErrorResponse({ status: 409, error: { detail: 'Déjà traitée' } })),
    ).toBeNull();
    const invalid = new HttpErrorResponse({
      status: 400,
      error: {
        errors: [
          {
            field: 'amount',
            message: 'Le montant doit être un nombre entier de MRU supérieur à 0',
          },
        ],
      },
    });
    expect(fieldErrors(invalid)['amount']).toContain('nombre entier');
    expect(cashError(new HttpErrorResponse({ status: 0 }))).toContain('Connexion perdue');
    expect(
      cashError(new HttpErrorResponse({ status: 409, error: { detail: 'Déjà traitée' } })),
    ).toBe('Déjà traitée');
  });
});
