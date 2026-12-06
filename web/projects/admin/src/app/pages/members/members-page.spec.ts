import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { summary } from '../dues/dues.testing';
import { MembersPage } from './members-page';

describe('MembersPage (registre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MembersPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MembersPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MembersPage);
    fixture.detectChanges();
    await wait(fixture);
    http
      .expectOne('/api/admin/members')
      .flush([
        summary(),
        summary({ id: 'm2', name: 'Fatimétou Sy', phone: '33445566', dueStatus: 'UP_TO_DATE' }),
        summary({
          id: 'm3',
          name: 'Ancien Membre',
          phone: '44556677',
          status: 'FORMER',
          dueStatus: null,
        }),
      ]);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const list = () => (fixture.nativeElement as HTMLElement).querySelector('ul')!;

  async function search(text: string) {
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#members-search',
    )!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await wait(fixture);
  }

  it('montre les actifs par défaut, et reste accessible', async () => {
    expect(list().textContent).toContain('Aminetou');
    expect(list().textContent).not.toContain('Ancien Membre');
    await verifyAccessibility(fixture.nativeElement);
  });

  it('filtre sans tenir compte de la casse ni des accents, sans requête', async () => {
    await search('FATIMETOU');
    expect(list().textContent).toContain('Fatimétou Sy');
    expect(list().textContent).not.toContain('Aminetou');
    await search('22 33');
    expect(list().textContent).toContain('Aminetou');
    http.expectNone('/api/admin/members');
  });
});
