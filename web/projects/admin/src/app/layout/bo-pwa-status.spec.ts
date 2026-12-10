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

  it('en ligne et à jour, n’affiche rien', () => {
    const { page } = create();
    expect(page.textContent?.trim()).toBe('');
  });

  it('hors ligne, annonce « Hors connexion » sans donnée métier', async () => {
    const { fixture, page, pwa } = create();
    pwa.online.set(false);
    fixture.detectChanges();
    const status = page.querySelector('[role="status"]')!;
    expect(status.textContent).toContain('Hors connexion');
    expect(status.textContent).toContain('les données métier ne sont pas disponibles');
    await verifyAccessibility(page);
  });

  it('une nouvelle version propose « Recharger », sans masquer « Hors connexion »', async () => {
    const { fixture, page, pwa } = create();
    const reload = vi.spyOn(pwa, 'reloadForUpdate').mockResolvedValue();
    pwa.online.set(false);
    pwa.updateAvailable.set(true);
    fixture.detectChanges();
    const banners = page.querySelectorAll('[role="status"]');
    expect(banners.length).toBe(2);
    expect(banners[0].parentElement).toBe(banners[1].parentElement);
    const button = page.querySelector('button')!;
    expect(button.textContent).toContain('Recharger');
    expect(button.className).toContain('min-h-11');
    button.click();
    expect(reload).toHaveBeenCalledOnce();
    await verifyAccessibility(page);
  });
});
