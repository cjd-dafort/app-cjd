import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { GrantForm } from './grant-form';
import { grant } from './reports.testing';

const OPTIONS = {
  grants: [],
  actions: [{ id: 'a1', label: 'Cours du soir (2025)' }],
  partners: [{ id: 'p1', label: 'AJDD' }],
};

describe('GrantForm (subvention)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<GrantForm>;

  function screen(wide: boolean) {
    vi.stubGlobal('matchMedia', () => ({
      matches: wide,
      media: '(min-width: 64rem)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  }

  async function open(id?: string, wide = false, partnerId: string | null = null) {
    screen(wide);
    await TestBed.configureTestingModule({
      imports: [GrantForm],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GrantForm);
    if (id) {
      fixture.componentRef.setInput('id', id);
    }
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/allocations/options').flush(OPTIONS);
    await wait(fixture);
    if (id) {
      http.expectOne(`/api/admin/grants/${id}`).flush(grant({ id, partnerId }));
      await wait(fixture);
    }
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const input = (id: string) => root().querySelector<HTMLInputElement>('#grant-' + id)!;
  function type(id: string, value: string) {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('téléphone (390 px) : refuse une saisie incomplète sans appeler l’API, focus sur le premier champ', async () => {
    await open();
    root().querySelector<HTMLButtonElement>('#grant-save-mobile')!.click();
    await wait(fixture);
    expect(root().textContent).toContain('Indiquez le bailleur');
    expect(document.activeElement?.id).toBe('grant-funder');
    await verifyAccessibility(root());
  });

  it('crée une subvention avec les montants entiers et revient aux rapports', async () => {
    await open(undefined, true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    type('funder', 'Bailleur X');
    type('title', 'Cours du bac');
    type('grantedAmount', '500 000');
    type('startDate', '2026-09-01');
    type('endDate', '2027-08-31');
    root().querySelector<HTMLSelectElement>('#grant-actionId')!.value = 'a1';
    root().querySelector<HTMLSelectElement>('#grant-actionId')!.dispatchEvent(new Event('change'));
    root().querySelector<HTMLButtonElement>('#grant-save')!.click();
    await wait(fixture);
    const call = http.expectOne('/api/admin/grants');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toMatchObject({
      funder: 'Bailleur X',
      grantedAmount: 500000,
      actionId: 'a1',
    });
    call.flush(grant());
    await wait(fixture);
    expect(navigate).toHaveBeenCalledWith(['/reports']);
  });

  it('ordinateur (1440 px) : modification versionnée, clôture, suppression proposée seulement sans opération', async () => {
    await open('g1', true);
    expect(input('funder').value).toBe('AJDD');
    expect(root().querySelector('#grant-delete')).toBeNull();
    expect(root().textContent).toContain('Clôturez-la');
    root().querySelector<HTMLButtonElement>('#grant-status')!.click();
    await wait(fixture);
    const close = http.expectOne('/api/admin/grants/g1/close');
    expect(close.request.body).toEqual({ version: 2 });
    close.flush(grant({ status: 'CLOSED', version: 3 }));
    await wait(fixture);
    expect(root().textContent).toContain('Subvention clôturée.');
    expect(root().querySelector('#grant-status')!.textContent).toContain('Rouvrir');
    await verifyAccessibility(root());
  });

  it('garde choisi le partenaire masqué depuis le rattachement (SPEC 007.2, FR-005)', async () => {
    await open('g1', true, 'masque');

    const select = root().querySelector<HTMLSelectElement>('#grant-partnerId')!;
    expect(select.value).toBe('masque');
    expect(select.selectedOptions[0].textContent).toContain('Partenaire masqué');
  });

  it('refuse une convention qui n’est pas un PDF', async () => {
    await open();
    const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
    const picker = input('agreement');
    Object.defineProperty(picker, 'files', { value: [file] });
    picker.dispatchEvent(new Event('change'));
    await wait(fixture);
    expect(root().textContent).toContain('La convention doit être un PDF.');
  });
});
