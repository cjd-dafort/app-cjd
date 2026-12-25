import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SessionService } from '../auth/session.service';
import { verifyAccessibility } from '../testing/axe';
import { BoTabBar } from './bo-tab-bar';
import { member, shellProviders } from './testing';

describe('BoTabBar', () => {
  async function create(url = '/') {
    TestBed.configureTestingModule({ imports: [BoTabBar], providers: shellProviders() });
    const session = TestBed.inject(SessionService);
    session.user.set(member('ADMIN'));
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(BoTabBar);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement, session };
  }

  it('est une navigation nommée, masquée dès 1024 px, avec Accueil, Actions, Actualités, Messages puis Plus', async () => {
    const { page } = await create();
    const nav = page.querySelector('nav')!;
    expect(nav.getAttribute('aria-label')).toBe('Navigation du backoffice');
    expect(nav.className).toContain('lg:hidden');
    const labels = Array.from(nav.querySelectorAll('a')).map((a) => a.textContent!.trim());
    expect(labels).toEqual(['Accueil', 'Actions', 'Actualités', 'Messages', 'Plus']);
  });

  it('marque l’onglet courant avec aria-current et un indicateur or', async () => {
    const { page } = await create('/');
    const [home, more] = Array.from(page.querySelectorAll('a'));
    expect(home.getAttribute('aria-current')).toBe('page');
    expect(more.getAttribute('aria-current')).toBeNull();
    expect(home.querySelector('span.bg-gold')).not.toBeNull();
  });

  it('marque « Plus » quand on est sur son écran', async () => {
    const { page } = await create('/more');
    const more = Array.from(page.querySelectorAll('a')).find((a) =>
      a.textContent!.includes('Plus'),
    )!;
    expect(more.getAttribute('aria-current')).toBe('page');
  });

  it('marque « Plus » sur un écran qu’il regroupe, et l’onglet sur ses sous-pages', async () => {
    const { page, fixture } = await create('/members/m1');
    const current = () =>
      Array.from(page.querySelectorAll('[aria-current="page"]')).map((a) => a.textContent!.trim());
    expect(current()).toEqual(['Plus']);
    await TestBed.inject(Router).navigateByUrl('/messages?id=1');
    fixture.detectChanges();
    expect(current()).toEqual(['Messages']);
  });

  it('chaque onglet a une zone tactile d’au moins 44 px et respecte la zone sûre', async () => {
    const { page } = await create();
    for (const link of Array.from(page.querySelectorAll('a'))) {
      expect(link.className).toContain('min-h-14');
    }
    expect(page.querySelector('nav')!.className).toContain('safe-area-inset-bottom');
  });

  it('est accessible (axe)', async () => {
    const { page } = await create();
    await verifyAccessibility(page);
  });
});
