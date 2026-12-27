import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../../auth/session.service';
import { verifyAccessibility } from '../../testing/axe';
import { wait } from '../cash/cash.testing';
import { transparencyStatus } from './reports.testing';
import { TransparencyCard } from './transparency-card';

describe('TransparencyCard', () => {
  let fixture: ComponentFixture<TransparencyCard>;
  let http: HttpTestingController;
  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent!.replace(/\s+/g, ' ');

  async function open(role: 'ADMIN' | 'TREASURER', statuses = [transparencyStatus()]) {
    await TestBed.configureTestingModule({
      imports: [TransparencyCard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).user.set({
      id: 'u1',
      name: 'Essai',
      initials: 'E',
      role,
      hasPassword: true,
    });
    fixture = TestBed.createComponent(TransparencyCard);
    fixture.componentRef.setInput('year', 2025);
    fixture.detectChanges();
    http.expectOne('/api/admin/transparency').flush(statuses);
    await wait(fixture);
  }

  afterEach(() => http.verify());

  it('synthèse publiée : date, langues, « Voir sur le site » ; le trésorier ne republie pas', async () => {
    await open('TREASURER');
    expect(root().querySelector('#reports-transparency-pill')!.textContent).toContain('Publié');
    expect(text()).toContain('Bilan publié le 15 septembre 2026 en français et en arabe.');
    expect(root().querySelector('#reports-transparency-site')!.getAttribute('href')).toBe(
      '/fr/transparence',
    );
    expect(root().querySelector('#reports-transparency-edit')).toBeNull();
  });

  it('chiffres modifiés depuis la publication : alerte et « Republier » pour l’administrateur', async () => {
    await open('ADMIN', [transparencyStatus({ figuresChanged: true, languages: ['fr'] })]);
    expect(root().querySelector('#reports-transparency-pill')!.textContent).toContain('Modifié');
    expect(text()).toContain('en français seulement');
    expect(root().querySelector('#reports-transparency-changed')).not.toBeNull();
    // SPEC 015.2 : « Republier » mène à la vérification, rien n'est publié d'ici.
    const link = root().querySelector('#reports-transparency-edit')!;
    expect(link.textContent).toContain('Republier');
    expect(link.getAttribute('href')).toBe('/reports/transparency/2025');
  });

  it('jamais publiée : « Préparer le bilan » pour l’administrateur, accessible', async () => {
    await open('ADMIN', []);
    expect(root().querySelector('#reports-transparency-pill')!.textContent).toContain('Non publié');
    expect(root().querySelector('#reports-transparency-site')).toBeNull();
    expect(root().querySelector('#reports-transparency-edit')!.textContent).toContain(
      'Préparer le bilan',
    );
    await verifyAccessibility(root());
  });
});
