import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { TransactionDetail as Detail } from './cash.models';
import { TransactionDetail } from './transaction-detail';
import { detail, wait } from './cash.testing';

describe('TransactionDetail (détail et validation)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransactionDetail>;

  async function open(transaction: Detail = detail()) {
    await TestBed.configureTestingModule({
      imports: [TransactionDetail],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', transaction.id);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne(`/api/admin/cashbook/transactions/${transaction.id}`).flush(transaction);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  afterEach(() => http.verify());

  it('montre montant, lignes de détail, justificatif et historique (US4-1)', async () => {
    await open();
    expect(q('#detail-title').textContent).toContain('Dépense à valider');
    expect(root().textContent).toContain('À valider');
    expect(root().textContent).toContain('Librairie [essai]');
    expect(root().textContent).toContain('2026-2027');
    expect(root().textContent).toContain('Espèces');
    const image = q<HTMLImageElement>('#receipt-zoom img');
    expect(image.getAttribute('src')).toBe('/api/admin/cashbook/receipts/r1');
    q<HTMLButtonElement>('#receipt-zoom').click();
    await wait(fixture);
    expect(q('#receipt-zoom').getAttribute('aria-expanded')).toBe('true');
    expect(root().textContent).toContain('Saisie');
  });

  it('valider : la dépense passe « Validée par … » (US4-2)', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-validate').click();
    await wait(fixture);
    const call = http.expectOne('/api/admin/cashbook/transactions/t1/validate');
    expect(call.request.body).toEqual({ version: 0, confirmedWarnings: [] });
    call.flush(
      detail({
        status: 'VALIDATED',
        decidedBy: 'Admin essai',
        decidedAt: '2026-10-07T11:02:00Z',
        canDecide: false,
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('Validée par Admin essai');
    expect(root().querySelector('#transaction-validate')).toBeNull();
  });

  it('refuser exige un motif (US4-3)', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-reject').click();
    await wait(fixture);
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    expect(q('#decision-reason-error').textContent).toContain('Indiquez le motif du refus');
    const area = q<HTMLTextAreaElement>('#decision-reason');
    area.value = 'Le reçu ne mentionne pas la quantité.';
    area.dispatchEvent(new Event('input'));
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    const call = http.expectOne('/api/admin/cashbook/transactions/t1/reject');
    expect(call.request.body.reason).toBe('Le reçu ne mentionne pas la quantité.');
    call.flush(
      detail({
        status: 'REJECTED',
        rejectReason: 'Le reçu ne mentionne pas la quantité.',
        canDecide: false,
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('« Le reçu ne mentionne pas la quantité. »');
  });

  it('déjà traitée ailleurs : message et état rechargé', async () => {
    await open();
    q<HTMLButtonElement>('#transaction-validate').click();
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/t1/validate')
      .flush({ detail: 'Déjà traitée' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/t1')
      .flush(detail({ status: 'VALIDATED', canDecide: false }));
    await wait(fixture);
    expect(root().textContent).toContain('Déjà traitée');
  });

  it('l’auteur ne voit pas les boutons de décision, mais le rappel de la règle', async () => {
    await open(detail({ canDecide: false }));
    expect(root().querySelector('#transaction-validate')).toBeNull();
    expect(root().textContent).toContain('ne peut pas être validée par la personne qui l’a saisie');
  });

  it('annuler une opération validée : motif, puis lien vers la contre-passation (US7)', async () => {
    await open(
      detail({
        type: 'INCOME',
        status: 'VALIDATED',
        signedAmount: 2000,
        canDecide: false,
        canCancel: true,
      }),
    );
    q<HTMLButtonElement>('#transaction-cancel').click();
    await wait(fixture);
    const area = q<HTMLTextAreaElement>('#decision-reason');
    area.value = 'Doublon';
    area.dispatchEvent(new Event('input'));
    q<HTMLButtonElement>('#decision-confirm').click();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/transactions/t1/cancel').flush(
      detail({
        type: 'INCOME',
        status: 'CANCELLED',
        cancelReason: 'Doublon',
        cancelledBy: 'Admin essai',
        reversedById: 't2',
        canDecide: false,
      }),
    );
    await wait(fixture);
    expect(root().textContent).toContain('Motif : « Doublon »');
    expect(q<HTMLAnchorElement>('#reversal-link').getAttribute('href')).toBe('/cash/t2');
  });

  it('opération introuvable', async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransactionDetail);
    fixture.componentRef.setInput('id', 'nope');
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne('/api/admin/cashbook/transactions/nope')
      .flush({}, { status: 404, statusText: 'Not Found' });
    await wait(fixture);
    expect(q('#transaction-missing')).toBeTruthy();
  });

  it('est accessible (axe)', async () => {
    await open();
    await verifyAccessibility(root());
  });
});
