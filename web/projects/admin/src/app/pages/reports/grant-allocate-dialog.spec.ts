import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { GrantAllocateDialog } from './grant-allocate-dialog';
import { AllocatableTransaction, GrantReport } from './reports.models';
import { allocatable, grantReport } from './reports.testing';

const INCOME = allocatable({
  id: 'o2',
  type: 'INCOME',
  label: 'Versement [essai]',
  amount: 250000,
  status: 'PENDING',
});
const OUTSIDE = allocatable({ id: 'o3', label: 'Transport [essai]', outsidePeriod: true });

describe('GrantAllocateDialog (« Rattacher », SPEC 015.1 US3)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GrantAllocateDialog>;
  let done: { report: GrantReport; count: number; ids: string[] }[];

  const list = (): TestRequest =>
    http.expectOne((r) => r.url === '/api/admin/grants/g1/allocatable');

  async function answer(items: AllocatableTransaction[], total = items.length) {
    const request = list();
    request.flush({ total, items });
    await wait(fixture);
    return request.request.params;
  }

  async function open(items: AllocatableTransaction[] = [allocatable(), INCOME], total?: number) {
    await TestBed.configureTestingModule({
      imports: [GrantAllocateDialog],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GrantAllocateDialog);
    done = [];
    fixture.componentInstance.allocated.subscribe((r) => done.push(r));
    fixture.componentRef.setInput('grantId', 'g1');
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await wait(fixture);
    return answer(items, total);
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root().querySelector<T>(s)!;
  const text = (s: string) => q(s).textContent!.replace(/\s+/g, ' ').trim();
  async function click(selector: string) {
    q(selector).click();
    await wait(fixture);
  }

  afterEach(() => http.verify());

  it('ordinateur : « Rattacher des dépenses » dans la colonne, avec l’avertissement avant de valider', async () => {
    await TestBed.configureTestingModule({
      imports: [GrantAllocateDialog],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GrantAllocateDialog);
    fixture.componentRef.setInput('grantId', 'g1');
    fixture.componentRef.setInput('inline', true);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('received', 1000);
    fixture.componentRef.setInput('spent', 900);
    fixture.detectChanges();
    await wait(fixture);
    expect((await answer([allocatable({ amount: 500 })])).get('type')).toBe('EXPENSE');
    expect(root().querySelector('bo-form-dialog, #allocate-all-dates')).toBeNull();
    expect(text('h2')).toBe('Rattacher des dépenses');
    expect(q<HTMLButtonElement>('#allocate-confirm').disabled).toBe(true);
    await click('#allocate-o1');
    expect(text('#allocate-confirm')).toBe('Rattacher 1 dépense');
    expect(text('#allocate-excess')).toMatch(/dépassent le montant reçu de 400 MRU/);
    await verifyAccessibility(root());
  });

  it('montre d’abord la période, puis cherche, filtre par type et élargit aux autres dates (US3-1)', async () => {
    const first = await open();
    expect(first.get('allDates')).toBe('false');
    expect(first.has('q')).toBe(false);
    expect(first.has('type')).toBe(false);
    expect(root().querySelectorAll('[data-allocatable]')).toHaveLength(2);
    expect(text('[data-allocatable="o1"]')).toContain('Cours et fournitures');
    expect(text('[data-allocatable="o2"]')).toContain('À valider');
    expect(text('#allocate-result')).toBe('2 opérations');
    await verifyAccessibility(root());

    await click('#allocate-type-EXPENSE');
    expect((await answer([allocatable()])).get('type')).toBe('EXPENSE');

    await click('#allocate-all-dates');
    const wide = await answer([allocatable(), OUTSIDE]);
    expect(wide.get('allDates')).toBe('true');
    expect(text('[data-allocatable="o3"]')).toContain('Hors période');

    q<HTMLInputElement>('#allocate-query').value = 'transport';
    q('#allocate-query').dispatchEvent(new Event('input'));
    q('form').dispatchEvent(new Event('submit'));
    await wait(fixture);
    expect((await answer([OUTSIDE])).get('q')).toBe('transport');
  });

  it('rattache en une fois les opérations cochées, même masquées par un filtre (US3-2)', async () => {
    await open();
    await click('#allocate-o2');
    await click('#allocate-type-EXPENSE');
    await answer([allocatable()]);
    await click('#allocate-o1');
    expect(text('#allocate-confirm')).toBe('Rattacher les 2 opérations');
    await click('#allocate-confirm');
    const call = http.expectOne({ method: 'POST', url: '/api/admin/grants/g1/allocations' });
    expect(call.request.body).toEqual({ transactionIds: ['o2', 'o1'] });
    const report = grantReport();
    call.flush(report);
    await wait(fixture);
    expect(done).toEqual([{ report, count: 2, ids: ['o2', 'o1'] }]);
  });

  it('nomme l’opération devenue non rattachable, la décoche et relit la liste (US3-3)', async () => {
    await open();
    await click('#allocate-o1');
    await click('#allocate-o2');
    await click('#allocate-confirm');
    http.expectOne('/api/admin/grants/g1/allocations').flush(
      {
        code: 'ALREADY_ALLOCATED',
        transactionId: 'o1',
        detail: '« Cahiers [essai] » est déjà rattachée.',
      },
      { status: 409, statusText: 'x' },
    );
    await wait(fixture);
    await answer([INCOME]);
    expect(done).toEqual([]);
    expect(text('#allocate-error')).toContain('« Cahiers [essai] » est déjà rattachée.');
    expect(text('#allocate-error')).toContain('Rien n’a été rattaché');
    expect(document.activeElement?.id).toBe('allocate-error');
    expect(q<HTMLInputElement>('#allocate-o2').checked).toBe(true);
    expect(text('#allocate-confirm')).toBe('Rattacher 1 opération');
  });

  it('subvention clôturée entre-temps : le dit et garde la sélection (US3-4)', async () => {
    await open();
    await click('#allocate-o1');
    await click('#allocate-confirm');
    http
      .expectOne('/api/admin/grants/g1/allocations')
      .flush(
        { code: 'GRANT_CLOSED', detail: 'Cette subvention est clôturée.' },
        { status: 422, statusText: 'x' },
      );
    await wait(fixture);
    expect(text('#allocate-error')).toBe('Cette subvention est clôturée.');
    expect(q<HTMLInputElement>('#allocate-o1').checked).toBe(true);
  });

  it('recherche en échec : l’erreur seule, sans annoncer une liste vide', async () => {
    await open();
    await click('#allocate-type-INCOME');
    list().flush(null, { status: 500, statusText: 'x' });
    await wait(fixture);
    expect(text('#allocate-error')).not.toBe('');
    expect(text('#allocate-result')).toBe('');
  });

  it('refuse sans appel une sélection vide ou de plus de 100 opérations (FR-008)', async () => {
    const many = Array.from({ length: 100 }, (_, i) => allocatable({ id: `m${i}` }));
    await open(many, 240);
    expect(text('#allocate-result')).toContain('240 opérations · les 100 plus récentes');
    await click('#allocate-confirm');
    expect(text('#allocate-error')).toBe('Cochez au moins une opération.');

    many.forEach((t) => q(`#allocate-${t.id}`).click());
    await click('#allocate-type-INCOME');
    await answer([INCOME]);
    await click('#allocate-o2');
    await click('#allocate-confirm');
    expect(text('#allocate-error')).toContain('confirmez en plusieurs fois');
  });
});
