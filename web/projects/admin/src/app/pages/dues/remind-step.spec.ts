import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { currentFiscalYear } from './dues.models';
import { line } from './dues.testing';
import { RemindStep } from './remind-step';
import { StepQueue } from './step-queue';

const YEAR = currentFiscalYear();

describe('RemindStep (relancer dans le panneau, SPEC 014.4)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<RemindStep>;
  const popup = { opener: {}, location: { href: '' }, close: vi.fn() };

  async function open() {
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    await TestBed.configureTestingModule({
      imports: [RemindStep],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RemindStep);
    fixture.componentRef.setInput('line', line());
    fixture.componentRef.setInput('year', YEAR);
    fixture.componentRef.setInput('changed', vi.fn());
    fixture.detectChanges();
    http.expectOne(`/api/admin/dues/m1/${YEAR}/reminder`).flush({
      language: 'FR',
      texts: { FR: 'Bonjour', AR: 'مرحبا' },
      whatsappNumber: '22222334455',
      lastRemindedAt: null,
      missingPaymentNumbers: [],
    });
    await wait(fixture);
  }

  afterEach(() => vi.restoreAllMocks());

  const root = () => fixture.nativeElement as HTMLElement;

  it('montre le message dans la langue du membre et la dernière relance', async () => {
    await open();
    expect(root().querySelector('textarea')!.value).toBe('Bonjour');
    expect(root().textContent).toContain('Jamais relancé cette année');
    await verifyAccessibility(root());
  });

  it('ouvre WhatsApp, note la relance et annonce « Message prêt »', async () => {
    await open();
    root().querySelector<HTMLButtonElement>('#remind-send')!.click();
    await wait(fixture);
    http
      .expectOne({ method: 'POST', url: `/api/admin/dues/m1/${YEAR}/reminders` })
      .flush({ remindedAt: new Date().toISOString() });
    await wait(fixture);
    expect(popup.location.href).toContain('wa.me/22222334455?text=Bonjour');
    expect(TestBed.inject(UndoToast).message()).toContain('Message prêt pour Aminetou');
  });
});

describe('StepQueue (sélection traitée à la suite)', () => {
  it('dit « Membre 1 sur 3 », passe au suivant et se termine', () => {
    const queue = new StepQueue();
    queue.start('pay', ['a', 'b', 'c']);
    expect(queue.position()).toBe('Membre 1 sur 3');
    expect(queue.next()).toBe('b');
    expect(queue.next()).toBe('c');
    expect(queue.next()).toBeNull();
    expect(queue.step()).toBeNull();
  });
});
