import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { DueLine, MemberDetail as Detail } from '../dues/dues.models';
import { dueOverview, grid, line, memberDetail, payment } from '../dues/dues.testing';
import { MemberDetail } from './member-detail';
import { MembersView } from './members-view';

describe('MemberDetail (fiche d’un membre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MemberDetail>;

  async function open(
    role: Role,
    member: Partial<Detail> = {},
    due: Partial<DueLine> = {},
    split = false,
  ) {
    const view = new MembersView();
    view.split.set(split);
    await TestBed.configureTestingModule({
      imports: [MemberDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MembersView, useValue: view },
      ],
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
    expect(root().querySelector('#member-no-remind')!.textContent).toContain(
      'Téléphone [À CONFIRMER]',
    );
  });

  it('signale un versement repris à dater et mène à sa saisie (SPEC 038, FR-022)', async () => {
    const pending = payment({ amount: 120, receiptNumber: null, datePending: true });
    await open('TREASURER', {
      history: [{ fiscalYear: 2026, label: '2026-2027', payments: [pending] }],
    });
    const history = root().querySelector('[aria-labelledby="member-history"]')!;
    expect(history.textContent).toContain('Date à confirmer');
    expect(history.querySelector('a[aria-label^="Confirmer la date"]')!.getAttribute('href')).toBe(
      '/cash/t1',
    );
    await verifyAccessibility(root());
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
    root().querySelector<HTMLButtonElement>('#member-anonymize')!.click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('member-anonymize-cancel'); // SPEC 027
  });

  it('la suppression d’un membre sans paiement s’ouvre sur « Garder » (SPEC 027)', async () => {
    await open('ADMIN', { history: [] });
    root().querySelector<HTMLButtonElement>('#member-delete')!.click();
    await wait(fixture);
    expect(document.activeElement?.id).toBe('member-delete-cancel');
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

  it('panneau PC : une seule pastille avec les mois dus, et la carte reste accessible', async () => {
    await open('TREASURER', {}, { status: 'LATE', dueMonths: [0, 1], remainingDue: 1000 }, true);
    expect(root().querySelector('dl')).toBeNull();
    expect(root().querySelector('h2')!.textContent).toContain('Aminetou');
    expect(root().querySelector('#member-due-state')!.textContent).toMatch(
      /En retard\s*1\s000\sMRU dus/,
    );
    expect(root().querySelector('#member-exempt')!.tagName).toBe('SELECT');
    expect(root().textContent).toContain('membre actif');
    expect(root().querySelector('#member-card')!.getAttribute('href')).toBe('/cards/m1');
    expect(root().querySelector('[aria-label="Fermer la fiche"]')).not.toBeNull();
    await verifyAccessibility(root());
  });

  it('garde le lien vers la carte quand sa lecture échoue', async () => {
    await open('TREASURER');
    fixture.componentInstance.card.set(null);
    await wait(fixture);
    const link = root().querySelector('#member-card')!;
    expect(link.getAttribute('href')).toBe('/cards/m1');
    expect(link.textContent).toContain('Voir la carte');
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
    const toast = TestBed.inject(UndoToast);
    expect(toast.message()).toBe('Fiche enregistrée');
    // La carte révoquée ne reviendrait pas : « Annuler » n'est pas proposé.
    expect(toast.undoable()).toBe(false);
    expect(root().querySelector('#member-pay')).toBeNull();
  });

  it('« Annuler » réenregistre les valeurs précédentes (SPEC 014.4, US4-2)', async () => {
    await open('TREASURER');
    const lang = root().querySelector<HTMLSelectElement>('#member-preferredLanguage')!;
    lang.value = 'AR';
    lang.dispatchEvent(new Event('change'));
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    http
      .expectOne({ method: 'PATCH', url: '/api/admin/members/m1' })
      .flush(memberDetail({ version: 1 }));
    await wait(fixture);
    const reread = async () => {
      http.expectOne('/api/admin/members/m1').flush(memberDetail({ version: 1 }));
      http
        .match((r) => r.url === '/api/admin/dues')
        .forEach((r) => r.flush(dueOverview({ lines: [] })));
      await wait(fixture);
      http.expectOne('/api/admin/members/m1/card').flush(null, { status: 404, statusText: 'x' });
      await wait(fixture);
    };
    await reread();
    TestBed.inject(UndoToast).runUndo();
    await wait(fixture);
    const undo = http.expectOne({ method: 'PATCH', url: '/api/admin/members/m1' });
    expect(undo.request.body).toMatchObject({ preferredLanguage: 'FR', version: 1 });
    undo.flush(memberDetail({ version: 2 }));
    await wait(fixture);
    await reread();
  });

  it('mène à la relance du membre (SPEC 014.3, US1-2)', async () => {
    await open('TREASURER', {}, { status: 'LATE' });
    expect(root().querySelector('#member-remind')!.getAttribute('href')).toContain(
      '/dues/remind?member=m1&year=',
    );
  });

  it('met le focus sur le titre à l’ouverture de la fiche', async () => {
    await open('TREASURER');
    expect(document.activeElement).toBe(root().querySelector('h1'));
  });

  async function show(id: string) {
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await wait(fixture);
  }

  const overviews = () =>
    http
      .match((r) => r.url === '/api/admin/dues')
      .forEach((r) => r.flush(dueOverview({ lines: [] })));

  const noCard = { activeCard: null, history: [], eligibility: { eligible: false } };

  it('vide la fiche précédente et ses saisies au changement de membre', async () => {
    await open('ADMIN');
    const detail = fixture.componentInstance;
    detail.exceptionAmount.set(50);
    detail.exceptionReason.set('motif');
    detail.cancelling.set(payment({}));
    detail.cancelReason.set('erreur');
    detail.error.set('Ancienne erreur');

    await show('m2');

    expect(detail.member()).toBeNull();
    expect(detail.current()).toBeNull();
    expect(detail.card()).toBeNull();
    expect(detail.exceptionAmount()).toBeNull();
    expect(detail.exceptionReason()).toBe('');
    expect(detail.cancelling()).toBeNull();
    expect(detail.cancelReason()).toBe('');
    expect(detail.error()).toBeNull();
    expect(root().querySelector('#member-anonymize')).toBeNull();
    expect(root().querySelector('#member-delete')).toBeNull();
    http.expectOne('/api/admin/members/m2').flush(memberDetail({ id: 'm2' }));
    overviews();
    await wait(fixture);
    http.expectOne('/api/admin/members/m2/card').flush(noCard);
  });

  it('ignore la fiche et la carte d’un membre quitté', async () => {
    await open('TREASURER');
    const detail = fixture.componentInstance;

    // La carte de m2 est encore attendue quand on passe à m3, dont la fiche arrive avant celle de m2.
    await show('m2');
    http.expectOne('/api/admin/members/m2').flush(memberDetail({ id: 'm2' }));
    overviews();
    await wait(fixture);
    const lateCard = http.expectOne('/api/admin/members/m2/card');
    await show('m3');
    const third = http.expectOne('/api/admin/members/m3');
    await show('m4');
    http.expectOne('/api/admin/members/m4').flush(memberDetail({ id: 'm4', name: 'Quatrième' }));
    overviews();
    await wait(fixture);
    http.expectOne('/api/admin/members/m4/card').flush(noCard);

    third.flush(memberDetail({ id: 'm3', name: 'Périmé' }));
    lateCard.flush({ ...noCard, eligibility: { eligible: true } });
    await wait(fixture);

    expect(detail.member()!.id).toBe('m4');
    expect(root().textContent).not.toContain('Périmé');
    expect(detail.card()!.eligibility.eligible).toBe(false);
  });

  it('n’affiche pas sur la fiche suivante le résultat d’une action de la précédente', async () => {
    await open('ADMIN');
    const detail = fixture.componentInstance;
    detail.exceptionAmount.set(50);
    detail.exceptionReason.set('motif');
    root()
      .querySelector('details form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    const pending = http.expectOne((r) => r.method !== 'GET' && r.url.includes('m1'));

    await show('m2');
    http.expectOne('/api/admin/members/m2').flush(memberDetail({ id: 'm2' }));
    overviews();
    await wait(fixture);
    http.expectOne('/api/admin/members/m2/card').flush(noCard);
    pending.flush(null);
    await wait(fixture);

    expect(detail.message()).toBeNull();
    expect(detail.error()).toBeNull();
  });
});
