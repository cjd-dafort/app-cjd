import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiSortableList } from './sortable-list';

interface Row {
  id: string;
  name: string;
}

@Component({
  imports: [UiSortableList],
  template: `
    <ui-sortable-list
      idPrefix="rows"
      [items]="items()"
      [label]="labelOf"
      [reorderable]="reorderable()"
      [listClass]="listClass()"
      (reordered)="orders.push($event)"
    >
      <ng-template let-item>
        <span class="row">{{ item.name }}</span>
      </ng-template>
    </ui-sortable-list>
  `,
})
class Host {
  readonly items = signal<Row[]>([
    { id: 'a', name: 'Alpha' },
    { id: 'b', name: 'Bravo' },
    { id: 'c', name: 'Charlie' },
  ]);
  readonly reorderable = signal(true);
  readonly listClass = signal('');
  readonly orders: string[][] = [];
  readonly labelOf = (row: Row) => row.name;
}

describe('UiSortableList', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  const button = (id: string) =>
    fixture.nativeElement.querySelector(`#${id}`) as HTMLButtonElement | null;

  it('affiche chaque ligne avec son contenu', () => {
    const rows = Array.from(fixture.nativeElement.querySelectorAll('.row')).map((e) =>
      (e as HTMLElement).textContent?.trim(),
    );
    expect(rows).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });

  it('applique listClass au conteneur de la liste et garde la disposition par défaut sans elle', () => {
    const list = () => fixture.nativeElement.querySelector('ul') as HTMLElement;
    expect(list().classList.contains('flex-col')).toBe(true);
    host.listClass.set('overflow-hidden divide-y');
    fixture.detectChanges();
    expect(list().classList.contains('overflow-hidden')).toBe(true);
    expect(list().classList.contains('divide-y')).toBe(true);
    expect(list().classList.contains('flex-col')).toBe(false);
    expect(button('rows-b-up')).not.toBeNull();
  });

  it('propose le nouvel ordre avec les boutons Monter et Descendre', () => {
    button('rows-b-up')?.click();
    button('rows-b-down')?.click();

    expect(host.orders).toEqual([
      ['b', 'a', 'c'],
      ['a', 'c', 'b'],
    ]);
  });

  it('ne propose rien au bord de la liste', () => {
    button('rows-a-up')?.click();
    button('rows-c-down')?.click();

    expect(host.orders).toEqual([]);
    expect(button('rows-a-up')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('nomme l’élément dans le libellé des boutons', () => {
    expect(button('rows-b-up')?.getAttribute('aria-label')).toBe('Monter « Bravo »');
    expect(button('rows-b-down')?.getAttribute('aria-label')).toBe('Descendre « Bravo »');
  });

  it('masque les boutons quand la liste n’est pas ordonnable', () => {
    host.reorderable.set(false);
    fixture.detectChanges();

    expect(button('rows-b-up')).toBeNull();
  });

  it('est accessible', async () => {
    await verifyAccessibility(fixture.nativeElement);
  });
});
