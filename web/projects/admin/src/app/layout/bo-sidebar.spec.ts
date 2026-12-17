import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { Role } from '../auth/auth.models';
import { SessionService } from '../auth/session.service';
import { verifyAccessibility } from '../testing/axe';
import { BoSidebar } from './bo-sidebar';
import { member, shellProviders } from './testing';

describe('BoSidebar', () => {
  async function create(role: Role = 'ADMIN', url = '/') {
    TestBed.configureTestingModule({ imports: [BoSidebar], providers: shellProviders() });
    const session = TestBed.inject(SessionService);
    session.user.set(member(role));
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(BoSidebar);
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

  it('est masqué sous 1024 px et nomme sa navigation', async () => {
    const { page } = await create();
    expect(page.className).toContain('hidden');
    expect(page.className).toContain('lg:block');
    expect(page.querySelector('nav')!.getAttribute('aria-label')).toBe('Menu du backoffice');
  });

  it('un administrateur voit logo, groupes titrés et toutes les entrées livrées', async () => {
    const { page } = await create('ADMIN');
    expect(page.textContent).toContain('C.J.D');
    expect(page.textContent).toContain('Backoffice');
    const titles = Array.from(page.querySelectorAll('nav [role=group] > span')).map((s) =>
      s.textContent!.trim(),
    );
    expect(titles).toEqual(['Contenu du site', 'Échanges', 'Finances', 'Réglages']);
    const labels = Array.from(page.querySelectorAll('nav a')).map((a) =>
      a.textContent!.trim().replace(/\s+/g, ' '),
    );
    expect(labels).toEqual([
      'Tableau de bord',
      'Page d’accueil',
      'Constat et résultats',
      'Actions',
      'Actualités',
      'Qui sommes-nous',
      'Bureau',
      'Partenaires',
      'Messages',
      'Caisse',
      'Cotisations',
      'Cartes de membre',
      'Rapports',
      'Paramètres du site',
      'Utilisateurs',
      'Journal d’activité',
    ]);
  });

  it('un éditeur ne voit que le tableau de bord, les actions, les actualités, qui sommes-nous, le bureau et les partenaires', async () => {
    const { page } = await create('EDITOR');
    expect(Array.from(page.querySelectorAll('nav a')).length).toBe(7);
    expect(page.textContent).not.toContain('Paramètres du site');
  });

  it('marque l’entrée courante (aria-current) et la seule', async () => {
    const { page } = await create('ADMIN', '/settings/users');
    const current = Array.from(page.querySelectorAll('nav a[aria-current="page"]'));
    expect(current.length).toBe(1);
    expect(current[0].textContent).toContain('Utilisateurs');
  });

  it('chaque entrée a une zone tactile d’au moins 44 px', async () => {
    const { page } = await create();
    for (const link of Array.from(page.querySelectorAll('nav a'))) {
      expect(link.className).toContain('min-h-11');
    }
  });

  it('affiche la pastille « N à compléter » des paramètres', async () => {
    const { fixture, page, http } = await create();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 4 });
    await fixture.whenStable();
    fixture.detectChanges();
    const settings = Array.from(page.querySelectorAll('nav a')).find((a) =>
      a.textContent!.includes('Paramètres du site'),
    )!;
    expect(settings.textContent).toContain('4 à compléter');
  });

  it('la carte (initiales, nom, rôle) mène à « Mon mot de passe »', async () => {
    const { page } = await create('ADMIN');
    const card = page.querySelector('a[href="/password"]')!;
    expect(card.getAttribute('href')).toBe('/password');
    expect(card.textContent).toContain('SC');
    expect(card.textContent).toContain('Salou Camara');
    expect(card.textContent).toContain('Administrateur');
    expect(card.textContent).toContain('Mon mot de passe');
  });

  it('« Voir le site » ouvre le site public dans un nouvel onglet (FR-007)', async () => {
    const { page } = await create();
    const link = Array.from(page.querySelectorAll('a')).find((a) =>
      a.textContent!.includes('Voir le site'),
    )!;
    expect(link.getAttribute('href')).toBe('/');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.className).toContain('min-h-11');
  });

  it('« Se déconnecter » ferme la session', async () => {
    const { page, session } = await create();
    const logout = vi.spyOn(session, 'logout').mockResolvedValue();
    (page.querySelector('button[aria-label="Se déconnecter"]') as HTMLButtonElement).click();
    expect(logout).toHaveBeenCalled();
  });

  it('est accessible (axe)', async () => {
    const { page, http } = await create();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 0 });
    await verifyAccessibility(page);
  });
});
