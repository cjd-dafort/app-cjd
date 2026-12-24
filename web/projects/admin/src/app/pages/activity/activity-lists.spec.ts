import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { ActivityDayList } from './activity-day-list';
import { ActivityTable } from './activity-table';
import { NOW, PURGE, ROLE_CHANGE, entry } from './activity.testing';

const ITEMS = [entry(), ROLE_CHANGE, PURGE];

function create(type: Type<unknown>): HTMLElement {
  const fixture = TestBed.createComponent(type);
  fixture.componentRef.setInput('items', ITEMS);
  fixture.componentRef.setInput('now', NOW);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const text = (node: Element) => node.textContent!.replace(/\s+/g, ' ').trim();

describe('ActivityTable (BO-PC-Journal)', () => {
  it('cinq colonnes nommées, nom entier, moment avec l’heure et domaine en texte', () => {
    const root = create(ActivityTable);
    expect([...root.querySelectorAll('th[scope=col]')].map(text)).toEqual([
      'Quand',
      'Qui',
      'Action',
      'Détail',
      'Domaine',
    ]);
    const rows = [...root.querySelectorAll('tbody tr')].map((row) =>
      [...row.querySelectorAll('td')].map(text),
    );
    expect(rows[0]).toEqual([
      'il y a 2 h',
      'FNFatoumata N.',
      'a publié une action',
      'Journée d’orientation',
      'Contenu',
    ]);
    expect(rows[1][0]).toBe('hier à 18:40');
    expect(rows[2][0]).toBe('28 sept. 2026 à 16:02');
    expect(root.querySelector('time')!.getAttribute('datetime')).toBe('2026-12-14T13:00:00Z');
  });

  it('initiales ignorées par le lecteur d’écran, axe sans violation', async () => {
    const root = create(ActivityTable);
    root
      .querySelectorAll('ui-avatar')
      .forEach((avatar) => expect(avatar.getAttribute('aria-hidden')).toBe('true'));
    await verifyAccessibility(root);
  });
});

describe('ActivityDayList (BO-Mobile-Journal)', () => {
  it('groupes de jour annoncés, prénom, heure seule sous un jour passé, domaine', () => {
    const root = create(ActivityDayList);
    expect([...root.querySelectorAll('h2')].map(text)).toEqual([
      'Aujourd’hui',
      'Hier',
      '28 septembre 2026',
    ]);
    root.querySelectorAll('section').forEach((section) => {
      const id = section.getAttribute('aria-labelledby')!;
      expect(section.querySelector('h2')!.id).toBe(id);
      expect(section.querySelectorAll('ul > li')).toHaveLength(1);
    });
    const [today, yesterday, older] = [...root.querySelectorAll('li')].map(text);
    expect(today).toContain('Fatoumata a publié une action');
    expect(today).toContain('il y a 2 h · Contenu');
    expect(yesterday).toContain('Salou a changé un rôle');
    expect(yesterday).toContain('18:40 · Utilisateurs');
    expect(yesterday).not.toContain('hier');
    expect(older).toContain('Publication automatique a purgé les messages');
  });

  it('axe sans violation', async () => {
    await verifyAccessibility(create(ActivityDayList));
  });
});
