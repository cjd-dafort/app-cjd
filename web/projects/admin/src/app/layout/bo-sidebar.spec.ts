import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { Role } from '../auth/auth.models';
import { SessionService } from '../auth/session.service';
import { MessagesCounter } from '../pages/messages/messages-counter';
import { verifyAccessibility } from '../testing/axe';
import { BoSidebar } from './bo-sidebar';
import { SIDEBAR_COLLAPSED_KEY, SidebarState } from './sidebar-state';
import { member, shellProviders } from './testing';

describe('BoSidebar', () => {
  afterEach(() => localStorage.clear());

  async function create(role: Role = 'ADMIN', url = '/', collapsed = false) {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    TestBed.configureTestingModule({ imports: [BoSidebar], providers: shellProviders() });
    const session = TestBed.inject(SessionService);
    session.user.set(member(role));
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(BoSidebar);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const render = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return {
      fixture,
      page,
      session,
      router,
      render,
      http: TestBed.inject(HttpTestingController),
      /** Bouton d'un menu principal, par le début de son nom accessible. */
      menu: (title: string) =>
        Array.from(page.querySelectorAll<HTMLButtonElement>('nav button[aria-expanded]')).find(
          (b) => b.querySelector('.sr-only')!.textContent!.trim().startsWith(title),
        )!,
      links: () =>
        Array.from(page.querySelectorAll('nav a')).map((a) =>
          (a.getAttribute('aria-label') ?? a.textContent!).trim().replace(/\s+/g, ' '),
        ),
    };
  }

  function menuTitles(page: HTMLElement): string[] {
    return Array.from(page.querySelectorAll('nav button[aria-expanded]')).map(
      (b) => b.querySelector('.sr-only')!.textContent!.trim().split(',')[0],
    );
  }

  it('est masqué sous 1024 px et nomme sa navigation', async () => {
    const { page } = await create();
    expect(page.className).toContain('hidden');
    expect(page.className).toContain('lg:block');
    expect(page.querySelector('nav')!.getAttribute('aria-label')).toBe('Menu du backoffice');
  });

  describe('déplié : menus principaux en accordéon (US1)', () => {
    it('« Tableau de bord » puis quatre menus principaux avec une icône (scénario 1)', async () => {
      const { page } = await create('ADMIN');
      expect(page.textContent).toContain('C.J.D');
      expect(page.textContent).toContain('Backoffice');
      expect(page.querySelector('nav a')!.textContent).toContain('Tableau de bord');
      expect(menuTitles(page)).toEqual(['Contenu du site', 'Échanges', 'Finances', 'Réglages']);
      for (const button of Array.from(page.querySelectorAll('nav button[aria-expanded]'))) {
        expect(button.querySelector('ui-icon')).not.toBeNull();
      }
    });

    it('sur le tableau de bord, aucun menu n’est ouvert', async () => {
      const { page, links } = await create('ADMIN', '/');
      expect(page.querySelectorAll('nav button[aria-expanded="true"]').length).toBe(0);
      expect(links()).toEqual(['Tableau de bord']);
    });

    it('seul le menu de la page affichée est ouvert, page marquée (scénario 1)', async () => {
      const { page, menu, links } = await create('ADMIN', '/settings/users');
      expect(menu('Réglages').getAttribute('aria-expanded')).toBe('true');
      expect(page.querySelectorAll('nav button[aria-expanded="true"]').length).toBe(1);
      expect(links()).toEqual([
        'Tableau de bord',
        'Paramètres du site',
        'Utilisateurs',
        'Journal d’activité',
        'Mon compte',
      ]);
      const current = Array.from(page.querySelectorAll('nav a[aria-current="page"]'));
      expect(current.length).toBe(1);
      expect(current[0].textContent).toContain('Utilisateurs');
    });

    it('une sous-page ouvre le menu de son écran (/cash/42 → Finances)', async () => {
      const { menu } = await create('ADMIN', '/cash/42');
      expect(menu('Finances').getAttribute('aria-expanded')).toBe('true');
    });

    it('l’entrée reste marquée sur ses sous-pages, sans marquer « Paramètres » sur « Utilisateurs »', async () => {
      const marked = (page: HTMLElement) =>
        Array.from(page.querySelectorAll('[aria-current="page"]')).map((a) =>
          a.textContent!.trim(),
        );
      const { page, fixture } = await create('ADMIN', '/members/m1');
      expect(marked(page)).toEqual(['Membres']);
      await TestBed.inject(Router).navigateByUrl('/settings/users');
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(marked(page)).toEqual(['Utilisateurs']);
    });

    it('cliquer un autre menu l’ouvre et ferme le précédent ; sous-menus sans icône (scénario 2)', async () => {
      const { menu, render, page, links } = await create('ADMIN', '/settings');
      menu('Finances').click();
      await render();
      expect(menu('Finances').getAttribute('aria-expanded')).toBe('true');
      expect(menu('Réglages').getAttribute('aria-expanded')).toBe('false');
      expect(links()).toEqual([
        'Tableau de bord',
        'Membres',
        'Caisse',
        'Cotisations',
        'Cartes de membre',
        'Rapports',
      ]);
      const panel = page.querySelector('#menu-finance')!;
      expect(panel.getAttribute('role')).toBe('group');
      expect(panel.querySelector('ui-icon')).toBeNull();
      expect(menu('Finances').getAttribute('aria-controls')).toBe('menu-finance');
    });

    it('changer de page rouvre le menu de la page affichée', async () => {
      const { menu, render, router } = await create('ADMIN', '/settings');
      menu('Finances').click();
      await render();
      await router.navigateByUrl('/messages');
      await render();
      expect(menu('Échanges').getAttribute('aria-expanded')).toBe('true');
      expect(menu('Finances').getAttribute('aria-expanded')).toBe('false');
    });

    it('un menu fermé affiche le total à traiter, lu avec son nom (scénarios 3 et 4)', async () => {
      const { menu, render } = await create('ADMIN', '/');
      const counters = TestBed.inject(MessagesCounter);
      counters.unread.set(3);
      counters.pendingExpenses.set(2);
      await render();
      expect(menu('Finances').textContent?.replace(/\s+/g, ' ')).toContain('Finances, 2 à traiter');
      expect(menu('Finances').textContent).toContain('2');
      expect(menu('Échanges').textContent?.replace(/\s+/g, ' ')).toContain('Échanges, 3 à traiter');
      // Ouvert, le total quitte le titre et chaque entrée garde sa pastille.
      menu('Finances').click();
      await render();
      expect(
        Array.from(
          menu('Finances').querySelectorAll('[aria-hidden="true"]'),
          (s) => s.textContent,
        ).join(' '),
      ).not.toContain('2');
      const cash = Array.from(document.querySelectorAll('#menu-finance a')).find((a) =>
        a.textContent!.includes('Caisse'),
      )!;
      expect(cash.textContent).toContain('2');
    });

    it('« N à compléter » des paramètres reste sur son entrée, hors du total', async () => {
      const { fixture, menu, render, http, page } = await create('ADMIN', '/settings');
      http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 4 });
      await fixture.whenStable();
      await render();
      const settings = Array.from(page.querySelectorAll('nav a')).find((a) =>
        a.textContent!.includes('Paramètres du site'),
      )!;
      expect(settings.textContent).toContain('4 à compléter');
      expect(menu('Réglages').querySelector('.sr-only')!.textContent!.trim()).toBe('Réglages');
    });

    it('le trésorier ne voit que les menus qui ont des entrées pour lui, sans pastille des dépenses', async () => {
      const { page, menu, render } = await create('TREASURER', '/cash');
      TestBed.inject(MessagesCounter).pendingExpenses.set(2);
      await render();
      expect(menuTitles(page)).toEqual(['Finances', 'Réglages']);
      expect(menu('Finances').querySelector('.sr-only')!.textContent!.trim()).toBe('Finances');
    });

    it('un éditeur ne voit ni Finances ni les paramètres', async () => {
      const { page } = await create('EDITOR', '/actions');
      expect(menuTitles(page)).toEqual(['Contenu du site', 'Échanges', 'Réglages']);
      expect(page.textContent).not.toContain('Paramètres du site');
    });

    it('chaque entrée et chaque menu a une zone tactile d’au moins 44 px', async () => {
      const { page } = await create('ADMIN', '/settings');
      for (const element of Array.from(page.querySelectorAll('nav a, nav button'))) {
        expect(element.className).toMatch(/min-h-11|h-11/);
      }
    });

    it('la carte (initiales, nom, rôle) mène à « Mon compte »', async () => {
      const { page } = await create('ADMIN');
      const card = page.querySelector('a[href="/account"]')!;
      expect(card.textContent).toContain('SC');
      expect(card.textContent).toContain('Salou Camara');
      expect(card.textContent).toContain('Administrateur');
      expect(card.textContent).toContain('Mon compte');
    });

    it('« Voir le site » ouvre le site public dans un nouvel onglet (SPEC 016, FR-007)', async () => {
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
      [...page.querySelectorAll('button')]
        .find((b) => b.textContent!.trim() === 'Se déconnecter')!
        .click();
      expect(logout).toHaveBeenCalled();
    });

    it('est accessible (axe), menu ouvert', async () => {
      const { page, http } = await create('ADMIN', '/settings');
      http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 0 });
      await verifyAccessibility(page);
    });
  });

  describe('réduit aux icônes (US2)', () => {
    function toggle(page: HTMLElement): HTMLButtonElement {
      return page.querySelector<HTMLButtonElement>(
        'button[aria-label="Réduire le menu"], button[aria-label="Déplier le menu"]',
      )!;
    }

    it('le bouton à côté du logo réduit puis déplie le menu, et garde le choix (scénarios 1 et 4)', async () => {
      const { page, render } = await create('ADMIN', '/cash');
      const aside = page.querySelector('aside')!;
      expect(aside.className).toContain('w-[264px]');
      expect(toggle(page).getAttribute('aria-expanded')).toBe('true');

      toggle(page).click();
      await render();
      expect(aside.className).toContain('w-[72px]');
      expect(toggle(page).getAttribute('aria-label')).toBe('Déplier le menu');
      expect(toggle(page).getAttribute('aria-expanded')).toBe('false');
      expect(TestBed.inject(SidebarState).collapsed()).toBe(true);
      expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('1');
      expect(page.textContent).not.toContain('Backoffice');

      toggle(page).click();
      await render();
      expect(aside.className).toContain('w-[264px]');
      expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('0');
    });

    it('l’état gardé s’applique dès l’affichage (scénario 4)', async () => {
      const { page } = await create('ADMIN', '/cash', true);
      expect(page.querySelector('aside')!.className).toContain('w-[72px]');
    });

    it('icônes seules : nom accessible et infobulle, totaux en pastille (scénario 2)', async () => {
      const { page, menu, render } = await create('ADMIN', '/', true);
      TestBed.inject(MessagesCounter).pendingExpenses.set(2);
      await render();
      const dashboard = page.querySelector('nav a')!;
      expect(dashboard.getAttribute('aria-label')).toBe('Tableau de bord');
      expect(dashboard.querySelector('span[aria-hidden="true"]')!.textContent).toBe(
        'Tableau de bord',
      );
      expect(dashboard.querySelector('span[aria-hidden="true"]')!.className).toContain(
        'group-focus-visible:block',
      );
      const finance = menu('Finances');
      expect(finance.textContent?.replace(/\s+/g, ' ')).toContain('Finances, 2 à traiter');
      const tips = Array.from(finance.querySelectorAll('span[aria-hidden="true"]')).map((s) =>
        s.textContent!.trim(),
      );
      expect(tips).toEqual(['2']);
      // Aucune entrée de sous-menu tant qu'aucun panneau n'est ouvert.
      expect(page.querySelectorAll('nav [role=group]').length).toBe(0);
    });

    it('le survol ou le focus ouvre le panneau, la sortie de la souris le ferme (spec 030, US1)', async () => {
      const { fixture, page } = await create('ADMIN', '/', true);
      const button = page.querySelector<HTMLButtonElement>('nav button[id^=menu-button-]')!;
      const group = button.parentElement!;
      group.dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('true');
      group.dispatchEvent(new MouseEvent('mouseleave'));
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      button.focus();
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('true');
    });

    it('Échap ferme le panneau ouvert au survol, le focus restant dans la page (WCAG 1.4.13)', async () => {
      const { fixture, page } = await create('ADMIN', '/', true);
      const button = page.querySelector<HTMLButtonElement>('nav button[id^=menu-button-]')!;
      button.parentElement!.dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();
      expect(button.getAttribute('aria-expanded')).toBe('false');
    });

    it('un clic ouvre le panneau flottant des sous-menus, page mise en valeur (scénario 3)', async () => {
      const { page, menu, render } = await create('ADMIN', '/cash', true);
      menu('Finances').click();
      await render();
      expect(menu('Finances').getAttribute('aria-expanded')).toBe('true');
      const panel = page.querySelector('#menu-finance')!;
      expect(panel.getAttribute('aria-label')).toBe('Finances');
      const current = panel.querySelector('a[aria-current="page"]')!;
      expect(current.textContent).toContain('Caisse');
      expect(current.className).toContain('bg-white/10');
      expect(panel.className).toContain('start-full');
    });

    it('Échap ferme le panneau et rend le focus à l’icône', async () => {
      const { page, menu, render } = await create('ADMIN', '/cash', true);
      menu('Finances').click();
      await render();
      page
        .querySelector('#menu-finance a')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await render();
      expect(page.querySelector('#menu-finance')).toBeNull();
      expect(document.activeElement).toBe(menu('Finances'));
    });

    it('un clic hors du menu ou un changement de page ferme le panneau', async () => {
      const { page, menu, render, router } = await create('ADMIN', '/cash', true);
      menu('Finances').click();
      await render();
      document.body.click();
      await render();
      expect(page.querySelector('#menu-finance')).toBeNull();

      menu('Réglages').click();
      await render();
      expect(page.querySelector('#menu-settings')).not.toBeNull();
      await router.navigateByUrl('/settings/users');
      await render();
      expect(page.querySelector('#menu-settings')).toBeNull();
    });

    it('le focus qui quitte l’icône et son panneau ferme le panneau', async () => {
      const { page, menu, render } = await create('ADMIN', '/cash', true);
      menu('Finances').click();
      await render();
      const link = page.querySelector<HTMLElement>('#menu-finance a')!;
      link.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: menu('Réglages') }),
      );
      await render();
      expect(page.querySelector('#menu-finance')).toBeNull();
    });

    it('aria-controls ne désigne que le panneau affiché', async () => {
      const { menu, render } = await create('ADMIN', '/', true);
      expect(menu('Finances').hasAttribute('aria-controls')).toBe(false);
      menu('Finances').click();
      await render();
      expect(menu('Finances').getAttribute('aria-controls')).toBe('menu-finance');
    });

    it('Échap masque les infobulles jusqu’au prochain mouvement (WCAG 1.4.13)', async () => {
      const { page, render } = await create('ADMIN', '/', true);
      const aside = page.querySelector('aside')!;
      aside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await render();
      expect(aside.getAttribute('data-tips')).toBe('off');
      aside.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      await render();
      expect(aside.hasAttribute('data-tips')).toBe(false);
    });

    it('le pied garde « Mon compte », « Voir le site » et « Se déconnecter » (FR-007)', async () => {
      const { page } = await create('ADMIN', '/', true);
      // Nom tiré du contenu (pastille puis texte masqué) : un aria-label cacherait les initiales visibles. Le nom annoncé
      // contient aussi ces initiales, seul texte affiché (WCAG 2.5.3, SPEC 027).
      const account = page.querySelector('a[href="/account"]')!;
      expect(account.hasAttribute('aria-label')).toBe(false);
      expect(account.textContent!.replace(/\s+/g, ' ')).toContain('SC, mon compte, Salou Camara');
      const site = page.querySelector('a[target="_blank"]')!;
      expect(site.getAttribute('aria-label')).toBe('Voir le site (nouvel onglet)');
      expect(page.querySelector('button[aria-label="Se déconnecter"]')).not.toBeNull();
    });

    it('est accessible (axe), panneau flottant ouvert', async () => {
      const { page, menu, render, http } = await create('ADMIN', '/cash', true);
      http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 0 });
      menu('Finances').click();
      await render();
      await verifyAccessibility(page);
    });
  });
});
