import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoPwaStatus } from './bo-pwa-status';
import { PwaService } from './pwa.service';

/** SPEC 018 : « Hors connexion » et « Recharger », visibles sur tous les écrans, connexion comprise. */
describe('BoPwaStatus', () => {
  function create() {
    const fixture = TestBed.createComponent(BoPwaStatus);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement, pwa: TestBed.inject(PwaService) };
  }

  afterEach(() => (document.body.innerHTML = ''));

  it('en ligne et à jour, n’affiche rien mais garde la région d’annonce prête', () => {
    const { page } = create();
    expect(page.textContent?.trim()).toBe('');
    // La région existe avant le message : sinon les lecteurs d'écran ne l'annoncent pas de façon fiable.
    expect(page.querySelectorAll('[role="status"]').length).toBe(1);
  });

  it('hors ligne, annonce « Hors connexion » dans la région déjà présente', async () => {
    const { fixture, page, pwa } = create();
    const region = page.querySelector('[role="status"]')!;
    pwa.online.set(false);
    fixture.detectChanges();
    expect(page.querySelector('[role="status"]')).toBe(region);
    expect(region.textContent).toContain('Hors connexion');
    expect(region.textContent).toContain('les données métier ne sont pas disponibles');
    await verifyAccessibility(page);
  });

  it('une nouvelle version propose « Recharger », bouton hors de la région, sans masquer « Hors connexion »', async () => {
    const { fixture, page, pwa } = create();
    const reload = vi.spyOn(pwa, 'reloadForUpdate').mockResolvedValue();
    pwa.online.set(false);
    pwa.updateAvailable.set(true);
    fixture.detectChanges();
    const region = page.querySelector('[role="status"]')!;
    expect(region.textContent).toContain('Hors connexion');
    expect(region.textContent).toContain('Une nouvelle version est disponible');
    const button = page.querySelector('button')!;
    expect(region.contains(button)).toBe(false);
    expect(button.textContent).toContain('Recharger');
    expect(button.className).toContain('min-h-11');
    button.click();
    expect(reload).toHaveBeenCalledOnce();
    await verifyAccessibility(page);
  });

  it('n’est jamais collante : elle ne peut pas masquer un champ qui reçoit le focus (WCAG 2.4.11)', () => {
    const { fixture, page, pwa } = create();
    pwa.online.set(false);
    pwa.updateAvailable.set(true);
    fixture.detectChanges();
    expect(page.innerHTML).not.toMatch(/\b(sticky|fixed)\b/);
  });
});
