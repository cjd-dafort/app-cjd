import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiStackedBar } from './stacked-bar';

@Component({
  imports: [UiStackedBar],
  template: `<div [attr.dir]="dir">
    <ui-stacked-bar label="Ressources 2025-2026" unit="MRU" [parts]="parts" />
  </div>`,
})
class Host {
  dir = 'ltr';
  parts = [
    { label: 'Dons', amount: 412000, percent: 54 },
    { label: 'Subventions', amount: 250000, percent: 32 },
    { label: 'Cotisations', amount: 96000, percent: 12 },
    { label: 'Autres', amount: 1000, percent: 0 },
  ];
}

describe('UiStackedBar', () => {
  function create(dir = 'ltr') {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.dir = dir;
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('résume les parts pour les lecteurs d’écran et les détaille dans la légende', () => {
    const root = create();
    const bar = root.querySelector('[role="img"]')!;
    expect(bar.getAttribute('aria-label')).toBe(
      'Ressources 2025-2026 : Dons 54 %, Subventions 32 %, Cotisations 12 %, Autres < 1 %',
    );
    const segments = bar.querySelectorAll('span');
    expect(segments).toHaveLength(4);
    expect(segments[0].className).toContain('bg-blue');
    expect(segments[1].className).toContain('bg-plum');
    expect(parseFloat(segments[0].style.inlineSize)).toBeCloseTo(54.29, 1);
    const items = root.querySelectorAll('li');
    expect(items[0].textContent!.replace(/\s+/g, '')).toBe('Dons412000MRU54%');
    expect(items[3].textContent).toContain('< 1 %');
  });

  it('est accessible, aussi de droite à gauche', async () => {
    await verifyAccessibility(create());
    await verifyAccessibility(create('rtl'));
  });
});
