import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { verifyAccessibility } from '../../testing/axe';
import { ActivityPage } from './activity-page';

describe('Journal d’activité (SPEC 011, FR-003)', () => {
  async function create() {
    await TestBed.configureTestingModule({
      imports: [ActivityPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(ActivityPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/admin/audit-log/authors').flush([{ id: 'u2', name: 'Fatoumata N.' }]);
    http
      .expectOne((r) => r.url === '/api/admin/audit-log')
      .flush({
        items: [
          {
            actorName: 'Fatoumata N.',
            label: 'Actualité « A » : publiée',
            contentType: 'NEWS',
            at: '2026-12-13T18:40:00Z',
          },
        ],
        total: 120,
        page: 0,
        size: 50,
      });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, http, root: fixture.nativeElement as HTMLElement };
  }

  it('liste les activités avec date exacte, nombre total et pages', async () => {
    const { root } = await create();
    expect(root.querySelector('h1')!.textContent).toContain('Journal d’activité');
    expect(root.textContent).toContain('120 activités');
    expect(root.querySelector('time')!.textContent).toContain('13 décembre 2026');
    expect(root.textContent).toContain('Page 1 sur 3');
    expect([...root.querySelectorAll('option')].map((o) => o.textContent!.trim())).toEqual([
      'Tous les auteurs',
      'Fatoumata N.',
    ]);
  });

  it('filtre par auteur et période : nouvelle requête, retour à la première page', async () => {
    const { fixture, http, root } = await create();
    const select = root.querySelector('select')!;
    select.value = 'u2';
    select.dispatchEvent(new Event('change'));
    const from = root.querySelector('input[type=date]') as HTMLInputElement;
    from.value = '2026-10-01';
    from.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    const request = http.expectOne((r) => r.url === '/api/admin/audit-log');
    expect(request.request.params.get('userId')).toBe('u2');
    expect(request.request.params.get('from')).toBe('2026-10-01');
    expect(request.request.params.get('page')).toBe('0');
    request.flush({ items: [], total: 0, page: 0, size: 50 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.textContent).toContain('Aucune activité pour ces filtres.');
  });

  it('accessibilité (axe-core) : aucune violation', async () => {
    const { root } = await create();
    await verifyAccessibility(root);
  });
});
