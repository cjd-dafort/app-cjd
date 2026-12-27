import { attentionSummary, desktopTodo, phoneTodo, todoView } from './todo-links';
import { TodoItem } from './dashboard.models';

describe('Éléments « À faire » (FR-007, SC-002)', () => {
  it('compte toutes les choses à faire (scénario 1) ou dit « Tout est à jour » (scénario 4)', () => {
    const items: TodoItem[] = [
      { type: 'NEW_MESSAGES', count: 3, titles: [] },
      { type: 'MISSING_ARABIC', kind: 'NEWS', count: 1, titles: ['Rentrée'], itemId: 'n1' },
    ];
    expect(attentionSummary(items)).toBe('4 choses demandent votre attention.');
    expect(attentionSummary([items[1]])).toBe('1 chose demande votre attention.');
    expect(attentionSummary([])).toBe('Tout est à jour.');
  });

  it('un contenu seul mène à son éditeur, plusieurs à la liste', () => {
    expect(
      todoView({ type: 'MISSING_ARABIC', kind: 'NEWS', count: 1, titles: ['A'], itemId: 'n1' })
        .target,
    ).toEqual({
      route: ['/news', 'n1'],
    });
    expect(
      todoView({ type: 'DRAFTS', kind: 'ACTION', count: 2, titles: ['A', 'B'] }).target,
    ).toEqual({
      route: ['/actions'],
    });
    expect(
      todoView({ type: 'DRAFTS', kind: 'HERO', count: 1, titles: ['Page d’accueil'] }).target.route,
    ).toEqual(['/home-page']);
    expect(
      todoView({ type: 'MISSING_ARABIC', kind: 'ABOUT', count: 1, titles: [] }).target.route,
    ).toEqual(['/about']);
  });

  it('chaque type mène à l’écran où il se traite', () => {
    const route = (item: TodoItem) => todoView(item).target;
    expect(route({ type: 'NEW_MESSAGES', count: 1, titles: [] })).toEqual({ route: ['/messages'] });
    expect(route({ type: 'SETTINGS_TO_COMPLETE', count: 1, titles: ['Bankily'] })).toEqual({
      route: ['/settings'],
    });
    expect(route({ type: 'FIGURES_TO_CONFIRM', count: 2, titles: [] })).toEqual({
      route: ['/findings'],
    });
    expect(route({ type: 'EXPENSES_TO_VALIDATE', count: 2, titles: [], amount: 20500 })).toEqual({
      route: ['/cash'],
      query: { status: 'PENDING' },
    });
    expect(route({ type: 'REJECTED_EXPENSES', count: 1, titles: [] })).toEqual({
      route: ['/cash'],
      query: { status: 'REJECTED' },
    });
    expect(route({ type: 'LATE_DUES', count: 4, titles: [], period: '2026-2027' })).toEqual({
      route: ['/dues'],
      query: { status: 'LATE' },
    });
  });

  it('textes au singulier et au pluriel, détail tronqué au-delà de trois titres', () => {
    expect(todoView({ type: 'NEW_MESSAGES', count: 1, titles: [] }).title).toBe(
      '1 nouveau message',
    );
    expect(todoView({ type: 'NEW_MESSAGES', count: 3, titles: [] }).title).toBe(
      '3 nouveaux messages',
    );
    const drafts = todoView({ type: 'DRAFTS', kind: 'NEWS', count: 4, titles: ['A', 'B', 'C'] });
    expect(drafts.title).toBe('4 brouillons à publier');
    expect(drafts.detail).toBe('Actualités · A · B · C · …');
    expect(
      todoView({ type: 'EXPENSES_TO_VALIDATE', count: 2, titles: [], amount: 20500 }).detail,
    ).toMatch(/^Caisse · 20\s500 MRU en attente$/);
    expect(todoView({ type: 'LATE_DUES', count: 1, titles: [], period: '2026-2027' }).detail).toBe(
      'Cotisations · exercice 2026-2027',
    );
  });

  it('ordinateur : les numéros de don sont retirés des paramètres ; le téléphone ne change pas', () => {
    const items: TodoItem[] = [
      { type: 'SETTINGS_TO_COMPLETE', count: 2, titles: ['Numéro Bankily', 'Numéro Masrvi'] },
      { type: 'DONATION_NUMBERS', count: 2, titles: ['Bankily', 'Masrvi'] },
    ];
    const titles = desktopTodo(items).map((todo) => todo.view.title);
    expect(titles).toEqual(['Ajouter les numéros Bankily et Masrvi']);
    expect(phoneTodo(items).map((item) => item.type)).toEqual(['SETTINGS_TO_COMPLETE']);
  });
});
