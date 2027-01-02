import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { currentFiscalYear } from '../dues/dues.models';
import { memberDetail } from '../dues/dues.testing';
import { MemberForm } from './member-form';

describe('MemberForm (ajouter un membre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MemberForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MemberForm],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(MemberForm);
    fixture.detectChanges();
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  it('exige nom et téléphone avant d’appeler l’API, et reste accessible', async () => {
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    expect(root().textContent).toContain('Saisissez le nom du membre');
    expect(root().textContent).toContain('Saisissez le numéro de téléphone');
    http.expectNone('/api/admin/members');
    expect(root().querySelector('#member-cancel')!.getAttribute('href')).toBe('/members');
    await verifyAccessibility(root());
  });

  it('avertit d’un doublon, propose la fiche existante puis enregistre sur confirmation', async () => {
    fixture.componentInstance.form.patchValue({ name: 'Mariem', phone: '33445566' });
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    http
      .expectOne('/api/admin/members')
      .flush(
        { code: 'DUPLICATE_CONTACT', existingMemberId: 'm9', detail: 'x' },
        { status: 409, statusText: 'Conflict' },
      );
    await wait(fixture);
    expect(root().querySelector('[role="alert"] p:not(:empty)')).not.toBeNull();
    expect(root().textContent).toContain('Doublon possible');
    expect(
      root().querySelector<HTMLAnchorElement>('#member-open-existing')!.getAttribute('href'),
    ).toBe('/members/m9');
    root().querySelector<HTMLButtonElement>('#member-save-anyway')!.click();
    await wait(fixture);
    const confirmed = http.expectOne('/api/admin/members');
    expect(confirmed.request.body.confirmedWarnings).toEqual(['DUPLICATE_CONTACT']);
    confirmed.flush(memberDetail({ id: 'm10' }));
  });

  it('exige un motif pour exempter, puis l’envoie avec la langue', async () => {
    fixture.componentInstance.form.patchValue({ name: 'Mariem', phone: '33445566' });
    expect(root().querySelector('#member-category-hint')).not.toBeNull();
    expect(root().querySelector('#member-exemptReason')).toBeNull();
    root().querySelector<HTMLInputElement>('#member-exempt')!.click();
    await wait(fixture);
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    expect(root().querySelector('#member-exemptReason-error')!.textContent).toContain('motif');
    await verifyAccessibility(root());

    fixture.componentInstance.form.patchValue({
      exemptReason: ' Décision du bureau ',
      preferredLanguage: 'AR',
      category: 'STUDENT',
    });
    await wait(fixture);
    expect(root().querySelector('#member-category-hint')).toBeNull();
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    const request = http.expectOne('/api/admin/members');
    expect(request.request.body).toMatchObject({
      preferredLanguage: 'AR',
      category: 'STUDENT',
      exemption: { reason: 'Décision du bureau' },
    });
    request.flush(memberDetail());
  });
});

describe('MemberForm (retirer une exemption)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MemberForm>;

  async function open(since: string, phone: string | null = '22000001') {
    await TestBed.configureTestingModule({
      imports: [MemberForm],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MemberForm);
    fixture.componentRef.setInput(
      'member',
      memberDetail({ phone, exemption: { since, reason: 'Décision du bureau' } }),
    );
    fixture.detectChanges();
    await wait(fixture);
  }

  const root = () => fixture.nativeElement as HTMLElement;

  async function save() {
    root().querySelector<HTMLButtonElement>('#member-save')!.click();
    await wait(fixture);
    const request = http.expectOne({ method: 'PATCH', url: '/api/admin/members/m1' });
    request.flush(memberDetail());
    return request.request.body;
  }

  afterEach(() => http.verify());

  it('« Annuler » ferme la fiche, et la saisie en cours est signalée', async () => {
    await open(`${currentFiscalYear()}-09-01`);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    fixture.componentInstance.form.controls.name.markAsDirty();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    expect(root().querySelector('#member-cancel')!.getAttribute('href')).toBe('/members');
  });

  it('enregistre un membre repris sans téléphone, sans en exiger un (SPEC 038)', async () => {
    await open(`${currentFiscalYear()}-09-01`, null);
    expect((await save()).phone).toBe('');
  });

  it('n’envoie rien sur l’exemption si elle ne change pas', async () => {
    await open(`${currentFiscalYear()}-09-01`);
    expect(root().querySelector<HTMLInputElement>('#member-exempt')!.checked).toBe(true);
    expect('exemption' in (await save())).toBe(false);
  });

  it('propose « posée par erreur » pendant l’exercice de la pose', async () => {
    await open(`${currentFiscalYear()}-09-01`);
    root().querySelector<HTMLInputElement>('#member-exempt')!.click();
    await wait(fixture);
    const radios = root().querySelectorAll<HTMLInputElement>('#member-removal input');
    expect(radios.length).toBe(2);
    expect(radios[0].checked).toBe(true);
    await verifyAccessibility(root());
    radios[1].click();
    await wait(fixture);
    expect(await save()).toMatchObject({ exemption: null, exemptionMistake: true });
  });

  it('ne propose que le retrait ordinaire pour une exemption plus ancienne', async () => {
    await open(`${currentFiscalYear() - 1}-10-05`);
    root().querySelector<HTMLInputElement>('#member-exempt')!.click();
    await wait(fixture);
    expect(root().querySelector('#member-removal')).toBeNull();
    expect(root().textContent).toContain('à partir de ce mois');
    const body = await save();
    expect(body.exemption).toBeNull();
    expect('exemptionMistake' in body).toBe(false);
  });
});
