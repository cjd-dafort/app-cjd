import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { recorded } from './dues.testing';
import { PaymentReceipt } from './payment-receipt';

const MESSAGE = '/api/admin/dues/payments/p1/message';
const PDF = '/api/admin/dues/payments/p1/receipt.pdf';

describe('PaymentReceipt (cotisation encaissée)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PaymentReceipt>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentReceipt],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentReceipt);
    fixture.componentRef.setInput('recorded', recorded());
    fixture.componentRef.setInput('fiscalYear', 2026);
    fixture.detectChanges();
    await wait(fixture);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'canShare');
    Reflect.deleteProperty(navigator, 'share');
  });

  const root = () => fixture.nativeElement as HTMLElement;
  const whatsapp = () => root().querySelector<HTMLButtonElement>('#receipt-whatsapp')!;

  it('montre la recette, le statut, le numéro et le PDF', async () => {
    expect(root().textContent).toContain('2 mois : septembre → octobre');
    expect(root().textContent).toMatch(/Caisse · Espèces · «\sCotisation\s»/);
    expect(root().textContent).toContain('À jour');
    expect(root().querySelector<HTMLAnchorElement>('#receipt-pdf')!.getAttribute('href')).toBe(PDF);
    await verifyAccessibility(root());
  });

  it('ouvre WhatsApp sur le message de l’API, sans rien envoyer', async () => {
    const popup = { location: { href: '' }, opener: {}, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    whatsapp().click();
    http.expectOne(MESSAGE).flush({
      language: 'AR',
      text: 'مرحبا',
      whatsappUrl: 'https://wa.me/22222334455?text=x',
    });
    await wait(fixture);
    expect(popup.location.href).toBe('https://wa.me/22222334455?text=x');
    expect(popup.opener).toBeNull();
  });

  it('partage le PDF avec le message quand l’appareil le permet', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    whatsapp().click();
    http.expectOne(MESSAGE).flush({ language: 'FR', text: 'Bonjour', whatsappUrl: null });
    http.expectOne(PDF).flush(new Blob(['%PDF'], { type: 'application/pdf' }));
    await wait(fixture);
    const data = share.mock.calls[0][0] as ShareData;
    expect(data.text).toBe('Bonjour');
    expect(data.files![0].name).toBe('recu-CJD-2026-0148.pdf');
  });

  it('explique l’absence de téléphone et les erreurs, fenêtre refermée', async () => {
    const popup = { location: { href: '' }, opener: {}, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    whatsapp().click();
    http.expectOne(MESSAGE).flush({ language: 'FR', text: 'x', whatsappUrl: null });
    await wait(fixture);
    expect(root().textContent).toContain('pas de numéro de téléphone');
    whatsapp().click();
    http
      .expectOne(MESSAGE)
      .flush({ detail: 'Paiement annulé.' }, { status: 409, statusText: 'Conflict' });
    await wait(fixture);
    expect(root().textContent).toContain('Paiement annulé.');
    expect(popup.close).toHaveBeenCalledTimes(2);
  });
});
