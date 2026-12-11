import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { dueOverview, memberDetail } from '../dues/dues.testing';
import { MemberDetail } from './member-detail';

describe('MemberDetail (fiche d’un membre)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<MemberDetail>;

  async function open(role: Role) {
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
            payments: [
              {
                id: 'p1',
                amount: 200,
                paidOn: '2026-10-02',
                cashTransactionId: 't1',
                cancelled: false,
              },
            ],
          },
        ],
      }),
    );
    http.match((r) => r.url === '/api/admin/dues').forEach((r) => r.flush(dueOverview()));
    await wait(fixture);
  }

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  it('montre l’historique avec un lien vers la caisse, et reste accessible', async () => {
    await open('TREASURER');
    expect(root().querySelector('a[href="/cash/t1"]')).not.toBeNull();
    await verifyAccessibility(root());
  });

  it('désactive l’annulation pour le trésorier, avec l’explication', async () => {
    await open('TREASURER');
    const cancel = [...root().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Annuler',
    )!;
    expect(cancel.disabled).toBe(true);
    expect(root().textContent).toContain('réservée aux administrateurs');
    expect(root().querySelector('#member-anonymize')).toBeNull();
    expect(root().querySelector('#member-delete')).toBeNull();
  });

  it('permet à l’administrateur d’anonymiser un membre qui a des paiements', async () => {
    await open('ADMIN');
    expect(root().querySelector('#member-anonymize')).not.toBeNull();
  });
});
