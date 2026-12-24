import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { DueLine, MemberDetail as Detail } from '../dues/dues.models';
import { dueOverview, grid, line, memberDetail, payment } from '../dues/dues.testing';
import { MemberDetail } from './member-detail';

describe('MemberDetail (fiche d’un membre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MemberDetail>;

  async function open(role: Role, member: Partial<Detail> = {}, due: Partial<DueLine> = {}) {
    await TestBed.configureTestingModule({
      imports: [MemberDetail],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Membre essai',
      initials: 'ME',
      role,
      hasPassword: true,
    });
    fixture = TestBed.createComponent(MemberDetail);
    fixture.componentRef.setInput('id', 'm1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/members/m1').flush(
      memberDetail({
        history: [
          {
            fiscalYear: 2026,
            label: '2026-2027',
            payments: [payment({ amount: 200, months: [{ month: 1, amount: 200 }] })],
          },
        ],
        ...member,
      }),
    );
    http
      .match((r) => r.url === '/api/admin/dues')
      .forEach((r) => r.flush(dueOverview({ lines: [line(due)] })));
    await wait(fixture);
    http
      .expectOne('/api/admin/members/m1/card')
      .flush({ activeCard: null, history: [], eligibility: { eligible: false } });
    await wait(fixture);
  }

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  it('montre l’historique avec un lien vers la caisse, et reste accessible', async () => {
    await open('TREASURER');
    expect(root().querySelector('a[href="/cash/t1"]')).not.toBeNull();
    await verifyAccessibility(root());
  });

  it('montre le reçu et les mois couverts, et l’envoie sur WhatsApp (SPEC 022, US2-8)', async () => {
    await open('TREASURER');
    expect(
      root().querySelector('a[href="/api/admin/dues/payments/p1/receipt.pdf"]')!.textContent,
    ).toContain('CJD-2026-0148');
    expect(root().querySelector('[aria-labelledby="member-history"]')!.textContent).toContain(
      'oct.',
    );
    const popup = { location: { href: '' }, opener: {}, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
    root()
      .querySelector<HTMLButtonElement>('button[aria-label^="Envoyer le reçu CJD-2026-0148"]')!
      .click();
    http.expectOne('/api/admin/dues/payments/p1/message').flush({
      language: 'FR',
      text: 'x',
      whatsappUrl: 'https://wa.me/22222334455?text=x',
    });
    await wait(fixture);
    expect(popup.location.href).toContain('https://wa.me/');
    vi.restoreAllMocks();
  });

  it('désactive la relance sans téléphone, avec l’explication (US5)', async () => {
    await open('TREASURER', { phone: null });
    const remind = root().querySelector<HTMLButtonElement>('#member-remind')!;
    expect(remind.disabled).toBe(true);
    expect(remind.getAttribute('aria-describedby')).toBe('member-no-remind');
    expect(root().querySelector('#member-no-remind')!.textContent).toContain('téléphone');
  });

  it('désactive l’annulation pour le trésorier, avec l’explication', async () => {
    await open('TREASURER');
    const cancel = [
      ...root().querySelectorAll<HTMLButtonElement>('[aria-labelledby="member-history"] button'),
    ].find((b) => b.textContent?.trim() === 'Annuler')!;
    expect(cancel.disabled).toBe(true);
    expect(root().textContent).toContain('réservée aux administrateurs');
    expect(root().querySelector('#member-anonymize')).toBeNull();
    expect(root().querySelector('#member-delete')).toBeNull();
  });

  it('permet à l’administrateur d’anonymiser un membre qui a des paiements', async () => {
    await open('ADMIN');
    expect(root().querySelector('#member-anonymize')).not.toBeNull();
  });

  it('montre la langue, l’exemption et les mois non concernés, sans proposer d’encaisser', async () => {
    await open(
      'TREASURER',
      {
        category: 'STUDENT',
        preferredLanguage: 'AR',
        exemption: { since: '2026-10-01', reason: 'Motif interne' },
      },
      { status: 'EXEMPT', months: grid('NOT_OWED', 'EXEMPT') },
    );
    expect(root().querySelector<HTMLSelectElement>('#member-preferredLanguage')!.value).toBe('AR');
    expect(root().querySelector<HTMLInputElement>('#member-exemptReason')!.value).toBe(
      'Motif interne',
    );
    expect(root().textContent).toContain('Décision du bureau');
    expect(root().querySelector('[aria-label="sept. : Non concerné"]')).not.toBeNull();
    expect(root().querySelector('#member-pay')).toBeNull();
    expect(root().querySelector('#member-missing-category')).toBeNull();
    await verifyAccessibility(root());
  });

  it('invite à compléter la catégorie et signale une part sans mois', async () => {
    await open(
      'TREASURER',
      { category: null },
      { status: 'UNKNOWN_AMOUNT', monthly: null, unallocated: 300 },
    );
    root().querySelector<HTMLButtonElement>('#member-missing-category button')!.click();
    expect(document.activeElement).toBe(root().querySelector('#member-category'));
    expect(root().querySelector('#member-unallocated')!.textContent).toContain('300');
  });

  it('montre le numéro, l’état de la carte, et mène à l’encaissement (SPEC 014.1, US1-3)', async () => {
    await open('TREASURER', { memberNumber: 'CJD-0014' });
    expect(root().querySelector('#member-number')!.textContent).toContain('CJD-0014');
    expect(root().querySelector('#member-card')!.textContent).toContain('Bloquée');
    expect(root().querySelector('#member-pay')!.getAttribute('href')).toContain(
      '/dues/pay?member=m1',
    );
  });

  it('enregistre le statut « Ancien » depuis la fiche (SPEC 014.1, US1-2)', async () => {
    await open('TREASURER');
    const status = root().querySelector<HTMLSelectElement>('#member-status')!;
    status.value = 'FORMER';
    status.dispatchEvent(new Event('change'));
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    const patch = http.expectOne({ method: 'PATCH', url: '/api/admin/members/m1' });
    expect(patch.request.body).toMatchObject({ status: 'FORMER', version: 0 });
    patch.flush(memberDetail({ status: 'FORMER', version: 1 }));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1').flush(memberDetail({ status: 'FORMER', version: 1 }));
    http
      .match((r) => r.url === '/api/admin/dues')
      .forEach((r) => r.flush(dueOverview({ lines: [] })));
    await wait(fixture);
    http.expectOne('/api/admin/members/m1/card').flush(null, { status: 404, statusText: 'x' });
    await wait(fixture);
    expect(root().textContent).toContain('Fiche enregistrée.');
    expect(root().querySelector('#member-pay')).toBeNull();
  });
});
