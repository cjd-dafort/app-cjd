import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../../testing/axe';
import { ActivityDayList } from './activity-day-list';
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

describe('ActivityDayList (BO-Mobile-Journal)', () => {
  it('groupes de jour annoncés, prénom, heure seule sous un jour passé, domaine', () => {
    const root = create(ActivityDayList);
    expect([...root.querySelectorAll('h2')].map(text)).toEqual([
      'Aujourd’hui',
      'Hier',
      '28 sept. 2026',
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
