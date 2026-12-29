import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me, Role } from '../auth/auth.models';
import { SessionService } from '../auth/session.service';
import { routes } from '../app.routes';
import { BoShell } from './bo-shell';
import { NAV_GROUPS } from './navigation';
import { NavigationService } from './navigation.service';
import { MessagesCounter } from '../pages/messages/messages-counter';

function user(role: Role): Me {
  return { id: 'u1', name: 'Salou Camara', initials: 'SC', role, hasPassword: true };
}

describe('NavigationService', () => {
  function create(role: Role | null) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const session = TestBed.inject(SessionService);
    if (role) {
      session.user.set(user(role));
    }
    return {
      navigation: TestBed.inject(NavigationService),
      http: TestBed.inject(HttpTestingController),
      session,
    };
  }

  const ids = (groups: { items: { id: string }[] }[]) =>
    groups.flatMap((group) => group.items.map((item) => item.id));

  it('un administrateur voit toutes les entrées livrées', () => {
    const { navigation } = create('ADMIN');
    expect(ids(navigation.sidebarGroups())).toEqual([
      'dashboard',
      'home-page',
      'findings',
      'actions',
      'news',
      'about',
      'board',
      'partners',
      'messages',
      'members',
      'cash',
      'dues',
      'cards',
      'reports',
      'settings',
      'users',
      'activity',
      'account',
    ]);
  });

  it('le trésorier ne voit que le tableau de bord, la caisse, les cotisations et les rapports, avec ses propres onglets (SPEC 013, 015)', () => {
    const { navigation } = create('TREASURER');
    expect(ids(navigation.sidebarGroups())).toEqual([
      'dashboard',
      'members',
      'cash',
      'dues',
      'cards',
      'reports',
      'account',
    ]);
    expect(navigation.tabs().map((tab) => tab.id)).toEqual([
      'dashboard',
      'cash',
      'dues',
      'reports',
      'more',
    ]);
  });

  it('un éditeur voit la page d’accueil et le constat, ni les paramètres ni les utilisateurs', () => {
    const { navigation } = create('EDITOR');
    expect(ids(navigation.sidebarGroups())).toEqual([
      'dashboard',
      'home-page',
      'findings',
      'actions',
      'news',
      'about',
      'board',
      'partners',
      'messages',
      'account',
    ]);
  });

  it('personne de connecté : aucune entrée', () => {
    const { navigation } = create(null);
    expect(navigation.sidebarGroups()).toEqual([]);
    expect(navigation.tabs().map((tab) => tab.id)).toEqual(['more']);
  });

  it('une entrée non livrée n’apparaît jamais, ni dans le menu ni dans « Plus »', () => {
    const { navigation } = create('ADMIN');
    const delivered = new Set(
      NAV_GROUPS.flatMap((g) => g.items)
        .filter((i) => i.delivered)
        .map((i) => i.id),
    );
    for (const id of [...ids(navigation.sidebarGroups()), ...ids(navigation.moreGroups())]) {
      expect(delivered.has(id)).toBe(true);
    }
  });

  it('les onglets sont les entrées à onglet livrées puis « Plus », au plus cinq', () => {
    const { navigation } = create('ADMIN');
    const tabs = navigation.tabs();
    expect(tabs.map((tab) => tab.id)).toEqual(['dashboard', 'actions', 'news', 'messages', 'more']);
    expect(tabs.length).toBeLessThanOrEqual(5);
    expect(tabs[tabs.length - 1].label).toBe('Plus');
  });

  it('« Plus » regroupe ce qui n’est pas dans les onglets, groupe par groupe', () => {
    const { navigation } = create('ADMIN');
    expect(navigation.moreGroups().map((g) => g.title)).toEqual([
      'Contenu du site',
      'Finances',
      'Réglages',
    ]);
    expect(ids(navigation.moreGroups())).toEqual([
      'home-page',
      'findings',
      'about',
      'board',
      'partners',
      'cash',
      'dues',
      'members',
      'cards',
      'reports',
      'settings',
      'users',
      'activity',
    ]);
  });

  it('pastille « N à compléter » sur les paramètres d’un administrateur', async () => {
    const { navigation, http } = create('ADMIN');
    navigation.sidebarGroups();
    TestBed.tick();
    http.expectOne('/api/admin/settings/summary').flush({ fieldsToComplete: 3 });
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 0 });
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve));
    const settings = navigation
      .sidebarGroups()
      .flatMap((g) => g.items)
      .find((i) => i.id === 'settings')!;
    expect(settings.badge).toBe('3 à compléter');
    http.verify();
  });

  it('pastille du nombre de messages non lus pour un administrateur et un éditeur (SPEC 009)', async () => {
    for (const role of ['ADMIN', 'EDITOR'] as const) {
      TestBed.resetTestingModule();
      const { navigation, http } = create(role);
      navigation.sidebarGroups();
      TestBed.tick();
      http.match('/api/admin/settings/summary').forEach((r) => r.flush({ fieldsToComplete: 0 }));
      http.expectOne('/api/admin/counters').flush({ unreadMessages: 3 });
      await new Promise((resolve) => setTimeout(resolve));
      const messages = navigation
        .sidebarGroups()
        .flatMap((g) => g.items)
        .find((i) => i.id === 'messages')!;
      expect(messages.badge).toBe('3');
      expect(navigation.tabs().find((t) => t.id === 'messages')!.badge).toBe('3');
    }
  });

  it('aucune pastille de messages à zéro, ni de demande du compteur sans compte', async () => {
    const { navigation, http } = create('ADMIN');
    navigation.sidebarGroups();
    TestBed.tick();
    http.match('/api/admin/settings/summary').forEach((r) => r.flush({ fieldsToComplete: 0 }));
    http.expectOne('/api/admin/counters').flush({ unreadMessages: 0 });
    await new Promise((resolve) => setTimeout(resolve));
    expect(
      navigation
        .sidebarGroups()
        .flatMap((g) => g.items)
        .find((i) => i.id === 'messages')!.badge,
    ).toBeNull();
  });

  it('pas de pastille à zéro, ni de demande du compteur pour un éditeur', () => {
    const { navigation, http } = create('EDITOR');
    navigation.sidebarGroups();
    TestBed.tick();
    http.expectNone('/api/admin/settings/summary');
    expect(
      navigation
        .sidebarGroups()
        .flatMap((g) => g.items)
        .every((i) => i.badge === null),
    ).toBe(true);
  });

  it('chaque entrée livrée a une route déclarée dans les routes de la coque', () => {
    const shell = routes.find((route) => route.component === BoShell)!;
    const declared = new Set((shell.children ?? []).map((child) => '/' + child.path));
    for (const item of NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.delivered)) {
      expect(declared.has(item.route)).toBe(true);
    }
  });

  it('le jeu d’onglets du trésorier est défini pour la SPEC 013 (Accueil, Caisse, Cotisations, Rapports)', () => {
    const rank = NAV_GROUPS.flatMap((g) => g.items)
      .filter((i) => i.treasurerTab !== undefined)
      .sort((a, b) => a.treasurerTab! - b.treasurerTab!)
      .map((i) => i.id);
    expect(rank).toEqual(['dashboard', 'cash', 'dues', 'reports']);
  });
  describe('SPEC 026 : menus principaux', () => {
    it('chaque menu a un identifiant et une icône ; le total ne compte que les pastilles numériques', () => {
      const { navigation } = create('ADMIN');
      const counters = TestBed.inject(MessagesCounter);
      counters.unread.set(3);
      counters.pendingExpenses.set(2);
      const groups = navigation.sidebarGroups();
      expect(groups.map((g) => [g.id, g.icon])).toEqual([
        ['dashboard', 'home'],
        ['content', 'file'],
        ['exchanges', 'mail'],
        ['finance', 'wallet'],
        ['settings', 'settings'],
      ]);
      const total = (id: string) => groups.find((g) => g.id === id)!.total;
      expect(total('exchanges')).toBe(3);
      expect(total('finance')).toBe(2);
      expect(total('settings')).toBe(0);
    });

    it('la pastille des dépenses à valider n’est que pour l’administrateur', () => {
      const { navigation } = create('TREASURER');
      TestBed.inject(MessagesCounter).pendingExpenses.set(2);
      const cash = navigation
        .sidebarGroups()
        .flatMap((g) => g.items)
        .find((i) => i.id === 'cash')!;
      expect(cash.badge).toBeNull();
    });

    it('la barre d’onglets et « Plus » restent sans pastille des dépenses (FR-009)', () => {
      const { navigation } = create('ADMIN');
      TestBed.inject(MessagesCounter).pendingExpenses.set(2);
      const mobile = [...navigation.tabs(), ...navigation.moreGroups().flatMap((g) => g.items)];
      expect(mobile.find((i) => i.id === 'cash')?.badge ?? null).toBeNull();
      const sidebarCash = navigation
        .sidebarGroups()
        .flatMap((g) => g.items)
        .find((i) => i.id === 'cash')!;
      expect(sidebarCash.badge).toBe('2');
    });

    it('menu d’une adresse : route exacte ou parente, sans requête ni ancre ; aucun pour le tableau de bord', () => {
      const { navigation } = create('ADMIN');
      expect(navigation.groupIdFor('/')).toBeNull();
      expect(navigation.groupIdFor('/cash')).toBe('finance');
      expect(navigation.groupIdFor('/cash/42?status=PENDING')).toBe('finance');
      expect(navigation.groupIdFor('/board#partners')).toBe('content');
      expect(navigation.groupIdFor('/settings/users')).toBe('settings');
      expect(navigation.groupIdFor('/cashier')).toBeNull();
      expect(navigation.groupIdFor('/password')).toBeNull();
    });
  });
});
