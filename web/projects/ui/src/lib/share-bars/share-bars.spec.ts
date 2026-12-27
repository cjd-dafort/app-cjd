import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiShareBars, UiShareLine } from './share-bars';

@Component({
  imports: [UiShareBars],
  template: `
    <ui-share-bars id="full" series="expense" [lines]="lines" />
    <ui-share-bars id="track" [track]="true" [lines]="lines" />
    <ui-share-bars id="none" [lines]="[]" />
  `,
})
class Host {
  lines: UiShareLine[] = [
    { label: 'Cours et fournitures', amount: 318000, percent: 99 },
    { label: 'Frais financiers', amount: 600, percent: 0 },
    { label: 'Transport', amount: 159000, percent: 1 },
  ];
}

describe('UiShareBars', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche montant et pourcentage, barre proportionnelle à la plus grande ligne', () => {
    const root = create();
    const items = root.querySelectorAll('#full li');
    expect(items.length).toBe(3);
    expect(items[0].textContent!.replace(/\s/g, ' ')).toContain('318 000 · 99 %');
    expect(items[1].textContent).toContain('< 1 %');
    const bars = root.querySelectorAll<HTMLElement>('#full [data-bar]');
    expect(bars[0].style.inlineSize).toBe('100%');
    expect(bars[2].style.inlineSize).toBe('50%');
    expect(bars[0].className).toContain('bg-expense');
  });

  it('piste : barre en part du total', () => {
    const bars = create().querySelectorAll<HTMLElement>('#track [data-bar]');
    expect(parseFloat(bars[0].style.inlineSize)).toBeCloseTo(66.6, 0);
    expect(bars[0].parentElement!.className).toContain('bg-share-track');
  });

  it('isole chaque pourcentage de gauche à droite (SPEC 008.1)', () => {
    const isolated = [...create().querySelectorAll('#full li bdi[dir="ltr"]')].map(
      (e) => e.textContent,
    );
    expect(isolated).toContain('99 %');
    expect(isolated).toContain('< 1 %');
  });

  it('dit quand il n’y a rien', () => {
    expect(create().querySelector('#none')!.textContent).toContain('Aucun montant');
  });

  it('est accessible', async () => {
    await verifyAccessibility(create());
  });
});
