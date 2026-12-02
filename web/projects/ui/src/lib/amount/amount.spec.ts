import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiAmount, formatMru } from './amount';

@Component({
  imports: [UiAmount],
  template: `
    <ui-amount id="income" [value]="12500" />
    <ui-amount id="expense" [value]="-8500" />
    <ui-amount id="transfer" kind="transfer" [value]="20000" />
    <ui-amount id="plain" kind="plain" [value]="217950" [unit]="false" />
    <ui-amount id="negative" kind="plain" [value]="-500" />
  `,
})
class Host {}

describe('UiAmount', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const text = (root: HTMLElement, id: string) =>
    root.querySelector('#' + id)!.textContent!.replace(/\s/g, ' ');

  it('formate un entier groupé, sans décimale', () => {
    expect(formatMru(217950).replace(/\s/g, ' ')).toBe('217 950');
    expect(formatMru(-8500).replace(/\s/g, ' ')).toBe('8 500');
  });

  it('signe et colore selon le sens', () => {
    const root = create();
    expect(text(root, 'income')).toBe('+12 500 MRU');
    expect(root.querySelector('#income')!.className).toContain('text-success');
    expect(text(root, 'expense')).toBe('−8 500 MRU');
    expect(root.querySelector('#expense')!.className).toContain('text-ink');
    expect(text(root, 'transfer')).toBe('↔ 20 000 MRU');
    expect(text(root, 'plain')).toBe('217 950');
    expect(text(root, 'negative')).toBe('−500 MRU');
    expect(root.querySelector('#negative')!.className).toContain('text-error');
  });

  it('isole le nombre de gauche à droite et utilise des chiffres tabulaires', () => {
    const bdi = create().querySelector('#income bdi')!;
    expect(bdi.getAttribute('dir')).toBe('ltr');
    expect(bdi.className).toContain('tabular-nums');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create());
  });
});
