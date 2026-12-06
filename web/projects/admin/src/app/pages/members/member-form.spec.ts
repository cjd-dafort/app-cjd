import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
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
    expect(
      root().querySelector<HTMLAnchorElement>('#member-open-existing')!.getAttribute('href'),
    ).toBe('/members/m9');
    root().querySelector<HTMLButtonElement>('#member-save-anyway')!.click();
    await wait(fixture);
    const confirmed = http.expectOne('/api/admin/members');
    expect(confirmed.request.body.confirmedWarnings).toEqual(['DUPLICATE_CONTACT']);
    confirmed.flush(memberDetail({ id: 'm10' }));
  });
});
