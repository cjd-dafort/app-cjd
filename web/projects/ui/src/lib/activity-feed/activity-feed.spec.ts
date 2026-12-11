import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiActivity, UiActivityFeed, initialsOf } from './activity-feed';

const NOW = new Date('2026-12-14T15:00:00Z');

@Component({
  imports: [UiActivityFeed],
  template: `<ui-activity-feed [items]="items()" [now]="now" />`,
})
class Host {
  readonly items = signal<UiActivity[]>([]);
  readonly now = NOW;
}

describe('UiActivityFeed', () => {
  function create(items: UiActivity[]) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.items.set(items);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche l’auteur, le libellé et la date relative avec majuscule', () => {
    const root = create([
      {
        actorName: 'Dialla',
        label: 'Action « Soutien aux candidats au baccalauréat » : publiée',
        at: '2026-12-14T13:00:00Z',
      },
      { actorName: 'Salou', label: 'Bureau modifié', at: '2026-12-13T18:40:00Z' },
    ]);
    const items = root.querySelectorAll('li');
    expect(items).toHaveLength(2);
    expect(items[0].querySelector('strong')!.textContent).toBe('Dialla');
    expect(items[0].textContent).toContain('Soutien aux candidats au baccalauréat');
    expect(items[0].querySelector('time')!.textContent!.trim()).toBe('Il y a 2 h');
    expect(items[0].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-14T13:00:00Z');
    expect(items[1].querySelector('time')!.textContent!.trim()).toBe('Hier à 18:40');
  });

  it('mode « exact » : date et heure complètes (journal)', () => {
    const fixture = TestBed.createComponent(UiActivityFeed);
    fixture.componentRef.setInput('items', [
      { actorName: 'Dialla', label: 'Publié', at: '2026-12-13T18:40:00Z' },
    ]);
    fixture.componentRef.setInput('dateMode', 'exact');
    fixture.detectChanges();
    const time = (fixture.nativeElement as HTMLElement).querySelector('time')!.textContent!.trim();
    expect(time).toContain('13 décembre 2026');
    expect(time).toContain('18:40');
  });

  it('sans activité : « Aucune activité récente »', () => {
    const root = create([]);
    expect(root.querySelector('ul')).toBeNull();
    expect(root.textContent).toContain('Aucune activité récente');
  });

  it('initiales : deux lettres au plus, en majuscules', () => {
    expect(initialsOf('Fatoumata N.')).toBe('FN');
    expect(initialsOf('salou')).toBe('S');
    expect(initialsOf('Publication automatique')).toBe('PA');
    expect(initialsOf('')).toBe('?');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(
      create([{ actorName: 'Dialla', label: 'Publié', at: '2026-12-14T13:00:00Z' }]),
    );
  });
});
