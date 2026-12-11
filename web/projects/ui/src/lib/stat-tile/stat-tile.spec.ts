import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiStatTile } from './stat-tile';

@Component({
  imports: [UiStatTile],
  template: `
    <ui-stat-tile id="income" label="Recettes" series="income" [value]="770000" />
    <ui-stat-tile
      id="result"
      label="Résultat"
      wideLabel="Résultat de l’exercice"
      [signed]="true"
      [value]="182000"
    />
    <ui-stat-tile id="loss" label="Résultat" [signed]="true" [value]="-500" />
  `,
})
class Host {}

describe('UiStatTile', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const text = (root: HTMLElement, id: string) =>
    root.querySelector('#' + id + ' bdi')!.textContent!.replace(/\s/g, ' ');

  it('affiche le montant groupé, signé et coloré pour un résultat', () => {
    const root = create();
    expect(text(root, 'income')).toBe('770 000');
    expect(root.querySelector('#income .bg-blue')).not.toBeNull();
    expect(text(root, 'result')).toBe('+182 000');
    expect(root.querySelector('#result .text-success')).not.toBeNull();
    expect(text(root, 'loss')).toBe('−500');
    expect(root.querySelector('#loss .text-error')).not.toBeNull();
    expect(root.querySelector('#result')!.textContent).toContain('Résultat de l’exercice');
  });

  it('est accessible', async () => {
    await verifyAccessibility(create());
  });
});
