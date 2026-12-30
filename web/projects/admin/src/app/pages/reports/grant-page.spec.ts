import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UndoToast } from '../../shared/undo-toast';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { GrantPage } from './grant-page';
import { Grant, GrantReport } from './reports.models';
import { allocatable, grantReport } from './reports.testing';

describe('GrantPage (fiche d’une subvention, SPEC 015.1)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GrantPage>;

  function data(grant: Partial<Grant> = {}, partial: Partial<GrantReport> = {}): GrantReport {
    const report = grantReport(partial);
    return { ...report, grant: { ...report.grant, ...grant } };
  }

  async function open(report: GrantReport = data(), wide = false) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await TestBed.configureTestingModule({
      imports: [GrantPage],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GrantPage);
    fixture.componentRef.setInput('id', 'g1');
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/grants/g1/report').flush(report);
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root().querySelector<T>(s)!;
  const text = (s: string) => q(s).textContent!.replace(/\s+/g, ' ').trim();
  async function click(selector: string) {
    q(selector).focus();
    q(selector).click();
    await wait(fixture);
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('téléphone (390 px) : chiffres, part du reçu dépensée et informations (US2-1)', async () => {
    await open(
      data({
        grantedAmount: 500000,
        partnerId: 'p1',
        partnerName: 'AJDD',
        titleAr: 'دروس',
        status: 'GRANTED',
      }),
    );
    expect(text('h1')).toBe('Subvention AJDD');
    expect(text('#grant-granted')).toBe('500 000');
    expect(text('#grant-received')).toBe('250 000');
    expect(text('#grant-spent')).toBe('80 000');
    expect(text('#grant-remaining')).toBe('170 000');
    expect(text('#grant-to-receive')).toBe('250 000');
    expect(text('#grant-share')).toBe('Montants en MRU · 32 % du reçu dépensé');
    expect(q('ui-progress-bar [role="img"]').getAttribute('aria-label')).toBe(
      '32 % du montant reçu dépensé',
    );
    expect(text('#grant-funder')).toBe('AJDD (partenaire)');
    expect(text('#grant-title')).toBe('Cours du bac 2025-2026');
    expect(q('#grant-title-ar span').getAttribute('lang')).toBe('ar');
    expect(q('#grant-title-ar span').getAttribute('dir')).toBe('rtl');
    expect(text('#grant-period')).toBe('1er sept. 2025 – 31 août 2026');
    expect(text('#grant-status')).toBe('Accordée');
    await verifyAccessibility(root());
  });

  it('ordinateur (1440 px) : intitulé complet et actions dans l’en-tête ; objet arabe absent (US2-1)', async () => {
    await open(data(), true);
    expect(text('h1')).toBe('Subvention AJDD — Cours du bac 2025-2026');
    expect(q('header #grant-export-pdf')).not.toBeNull();
    expect(q('header #grant-edit').getAttribute('href')).toBe('/reports/grants/g1/edit');
    expect(text('#grant-title-ar')).toBe('[À CONFIRMER]');
    await verifyAccessibility(root());
  });

  it('liste recettes et dépenses, avec le numéro du justificatif ou « Sans justificatif » (US2-2)', async () => {
    const report = data();
    report.transactions.push({
      ...report.transactions[1],
      id: 't4',
      label: 'Eau [essai]',
      status: 'PENDING',
      counted: false,
      receiptId: null,
      receiptNumber: null,
      receiptReference: null,
      receiptContentType: null,
    });
    await open(report);
    expect(text('#grant-incomes-title')).toBe('Recettes reçues · 1');
    expect(text('#grant-expenses-title')).toBe('Dépenses financées · 3');
    expect(text('[data-line="t1"]')).toContain('+250 000');
    expect(text('[data-line="t2"]')).toContain('03/09');
    expect(text('#grant-receipt-t2')).toBe('J-01');
    expect(text('[data-line="t3"]')).toContain('Annulée');
    expect(text('[data-line="t4"]')).toContain('À valider');
    expect(text('[data-line="t4"]')).toContain('Sans justificatif');
  });

  it('le numéro ouvre le justificatif dans la visionneuse (US2-2)', async () => {
    await open();
    await click('#grant-receipt-t2');
    expect(q('#receipt-viewer')).not.toBeNull();
    expect(q('#receipt-viewer-image').getAttribute('src')).toBe('/api/admin/cashbook/receipts/r2');
    expect(q('#receipt-viewer-download').getAttribute('href')).toBe(
      '/api/admin/cashbook/receipts/r2?download=1',
    );
  });

  it('avertit d’abord du dépassement du reçu seul (US2-3)', async () => {
    await open(data({ receivedOverrun: 7000, remaining: -7000, spentShare: 103 }));
    expect(text('#grant-received-overrun')).toContain('montant reçu de 7 000 MRU');
    expect(q('#grant-overrun')).toBeNull();
    expect(q('#grant-no-overrun')).toBeNull();
    expect(text('#grant-remaining')).toBe('−7 000');
    expect(text('#grant-share')).toContain('103 % du reçu dépensé');
    const bar = q('ui-progress-bar [role="img"] > div');
    expect(bar.style.getPropertyValue('inline-size')).toBe('100%');
  });

  it('ajoute un message distinct quand l’accordé est aussi dépassé (US2-3)', async () => {
    await open(data({ receivedOverrun: 60000, overrun: 10000 }));
    expect(text('#grant-received-overrun')).toContain('60 000 MRU');
    expect(text('#grant-overrun')).toContain('montant accordé de 10 000 MRU');
    await verifyAccessibility(root());
  });

  it('sans opération : chaque liste le dit, 0 % et exports possibles', async () => {
    await open(
      data({ received: 0, spent: 0, spentShare: 0 }, { transactions: [], byCategory: [] }),
    );
    expect(root().textContent).toContain('Aucune recette rattachée.');
    expect(root().textContent).toContain('Aucune dépense rattachée.');
    expect(text('#grant-share')).toContain('0 % du reçu');
    expect(q('#grant-export-xlsx')).not.toBeNull();
  });

  it('« Rattacher » met la fiche à jour et rend le focus au bouton (US3-2)', async () => {
    await open(data({}, { transactions: [] }));
    await click('#grant-allocate');
    http
      .expectOne((r) => r.url === '/api/admin/grants/g1/allocatable')
      .flush({ total: 1, items: [allocatable()] });
    await wait(fixture);
    await click('#allocate-o1');
    await click('#allocate-confirm');
    http.expectOne('/api/admin/grants/g1/allocations').flush(data());
    await wait(fixture);
    expect(text('#grant-message')).toBe('1 opération rattachée.');
    expect(text('#grant-expenses-title')).toBe('Dépenses financées · 2');
    expect(q('#allocate-confirm')).toBeNull();
    expect(document.activeElement?.id).toBe('grant-allocate');
  });

  it('ordinateur : rattachement dans la colonne, annulable (SPEC 015.1)', async () => {
    await open(data({}, { transactions: [] }), true);
    await click('#grant-allocate');
    http
      .expectOne((r) => r.url === '/api/admin/grants/g1/allocatable')
      .flush({ total: 1, items: [allocatable()] });
    await wait(fixture);
    expect(root().querySelector('bo-form-dialog')).toBeNull();
    await click('#allocate-o1');
    await click('#allocate-confirm');
    http.expectOne('/api/admin/grants/g1/allocations').flush(data());
    await wait(fixture);
    const toast = TestBed.inject(UndoToast);
    expect(toast.message()).toBe('1 dépense rattachée');
    expect(q('#allocate-confirm')).toBeNull();

    toast.runUndo();
    await wait(fixture);
    http
      .expectOne('/api/admin/allocations/o1')
      .flush({ grantId: 'g1', actionId: 'a1', version: 0 });
    await wait(fixture);
    const put = http.expectOne({ method: 'PUT', url: '/api/admin/allocations/o1' });
    expect(put.request.body).toEqual({ grantId: null, actionId: 'a1', version: 0 });
    put.flush({});
    await wait(fixture);
    http.expectOne('/api/admin/grants/g1/report').flush(data({}, { transactions: [] }));
    await wait(fixture);
    expect(text('#grant-expenses-title')).toBe('Dépenses financées · 0');
  });

  it('fermer « Rattacher » sans confirmer rend aussi le focus', async () => {
    await open();
    await click('#grant-allocate');
    http
      .expectOne((r) => r.url === '/api/admin/grants/g1/allocatable')
      .flush({ total: 0, items: [] });
    await wait(fixture);
    await click('#allocate-dialog-close');
    expect(document.activeElement?.id).toBe('grant-allocate');
  });

  it('subvention clôturée : « Rattacher » n’est pas proposé (US3-4)', async () => {
    await open(data({ status: 'CLOSED' }));
    expect(q('#grant-allocate')).toBeNull();
    expect(text('#grant-status')).toBe('Clôturée');
  });

  for (const [format, us] of [
    ['pdf', 'US4-1'],
    ['xlsx', 'US4-2'],
  ] as const) {
    it(`télécharge le rapport ${format} sans quitter la fiche (${us})`, async () => {
      vi.stubGlobal(
        'URL',
        Object.assign(URL, {
          createObjectURL: () => 'blob:essai',
          revokeObjectURL: () => undefined,
        }),
      );
      const names: string[] = [];
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        names.push(this.download);
      });
      await open();
      expect(text('#grant-review-labels')).toContain('relisez les libellés');
      await click(`#grant-export-${format}`);
      expect(text('#grant-exporting')).toContain('Préparation du rapport');
      await click('#grant-export-pdf'); // un second appui n'envoie rien pendant l'attente
      const call = http.expectOne(`/api/admin/grants/g1/report.${format}`);
      expect(call.request.responseType).toBe('blob');
      call.flush(new Blob(['x']));
      await wait(fixture);
      expect(names).toHaveLength(1);
      expect(names[0]).toMatch(new RegExp(`^rapport-subvention-\\d{4}-\\d{2}-\\d{2}\\.${format}$`));
      expect(q('#grant-exporting')).toBeNull();
      expect(text('#grant-exported')).toContain('téléchargé');
    });
  }

  it('partenaire renommé : la fiche porte son nom actuel (FR-003)', async () => {
    await open(data({ partnerId: 'p1', partnerName: 'Nouveau nom', funder: 'Ancien nom' }));
    expect(text('#grant-funder')).toContain('Nouveau nom');
    expect(text('h1')).toContain('Nouveau nom');
  });

  it('échec de l’export : un message le dit et la fiche reste ouverte (US4-3)', async () => {
    await open();
    await click('#grant-export-pdf');
    http
      .expectOne('/api/admin/grants/g1/report.pdf')
      .flush(new Blob(['{}']), { status: 500, statusText: 'x' });
    await wait(fixture);
    expect(text('#grant-export-error')).toContain('Le rapport PDF n’a pas été téléchargé.');
    expect(text('#grant-expenses-title')).toContain('Dépenses financées');
    expect(q('#grant-export-pdf').getAttribute('aria-disabled')).toBeNull();
  });
});
