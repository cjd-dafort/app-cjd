import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { Role } from '../../auth/auth.models';
import { SessionService } from '../../auth/session.service';
import { member, shellProviders } from '../../layout/testing';
import { verifyAccessibility } from '../../testing/axe';
import { More } from './more';

describe('More', () => {
  async function create(role: Role = 'ADMIN') {
    TestBed.configureTestingModule({ imports: [More], providers: shellProviders() });
    const session = TestBed.inject(SessionService);
    session.user.set(member(role));
    const fixture = TestBed.createComponent(More);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return {
      fixture,
      page: fixture.nativeElement as HTMLElement,
      session,
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('affiche la carte, les groupes du reste de la navigation, « Voir le site » et « Se déconnecter »', async () => {
    const { page, http } = await create();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 0 });
    expect(page.querySelector('h1')!.textContent).toBe('Plus');
    const card = page.querySelector('a[href="/password"]')!;
    expect(card.textContent).toContain('Salou Camara');
    expect(card.textContent).toContain('Administrateur');
    const groups = Array.from(page.querySelectorAll('h2')).map((h) => h.textContent!.trim());
    expect(groups).toEqual(['Contenu du site', 'Finances', 'Réglages']);
    expect(page.textContent).toContain('Voir le site');
    expect(page.textContent).toContain('Se déconnecter');
  });

  it('n’affiche aucune entrée d’écran non livré (ni Rapports) ni ce qui est déjà en onglet', async () => {
    const { page } = await create();
    expect(page.textContent).toContain('Caisse'); // livrée par la SPEC 013
    expect(page.textContent).toContain('Cotisations'); // livrée par la SPEC 014
    expect(page.textContent).not.toContain('Rapports');
    expect(page.textContent).not.toContain('Rapports');
    expect(page.textContent).not.toContain('Actions');
  });

  it('un éditeur ne voit ni paramètres ni utilisateurs', async () => {
    const { page } = await create('EDITOR');
    expect(page.textContent).not.toContain('Paramètres du site');
    expect(page.textContent).not.toContain('Utilisateurs');
  });

  it('affiche la pastille « N à compléter » sur les paramètres', async () => {
    const { fixture, page, http } = await create();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 2 });
    await fixture.whenStable();
    fixture.detectChanges();
    const row = Array.from(page.querySelectorAll('li a')).find((a) =>
      a.textContent!.includes('Paramètres du site'),
    )!;
    expect(row.textContent).toContain('2 à compléter');
  });

  it('chaque ligne a une zone tactile d’au moins 44 px', async () => {
    const { page } = await create();
    for (const link of Array.from(page.querySelectorAll('li a, li button'))) {
      expect(link.className).toContain('min-h-14');
    }
  });

  it('« Se déconnecter » ferme la session', async () => {
    const { page, session } = await create();
    const logout = vi.spyOn(session, 'logout').mockResolvedValue();
    const button = Array.from(page.querySelectorAll('button')).find((b) =>
      b.textContent!.includes('Se déconnecter'),
    )!;
    button.click();
    expect(logout).toHaveBeenCalled();
  });

  it('sur grand écran, revient au tableau de bord (et suit le redimensionnement)', async () => {
    let listener: (() => void) | null = null;
    const query = {
      matches: true,
      addEventListener: (_: string, fn: () => void) => (listener = fn),
      removeEventListener: () => undefined,
    };
    vi.stubGlobal('matchMedia', () => query);
    try {
      TestBed.configureTestingModule({ imports: [More], providers: shellProviders() });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      TestBed.createComponent(More);
      expect(navigate).toHaveBeenCalledWith('/');
      navigate.mockClear();
      query.matches = false;
      listener!();
      expect(navigate).not.toHaveBeenCalled();
      query.matches = true;
      listener!();
      expect(navigate).toHaveBeenCalledWith('/');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('est accessible (axe)', async () => {
    const { page, http } = await create();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 1 });
    await verifyAccessibility(page);
  });
});
