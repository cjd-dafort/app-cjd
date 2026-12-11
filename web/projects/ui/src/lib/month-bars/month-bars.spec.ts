import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiMonthAmounts, UiMonthBars, niceStep } from './month-bars';

const MONTHS: UiMonthAmounts[] = Array.from({ length: 12 }, (_, i) => {
  const month = ((8 + i) % 12) + 1;
  const year = month >= 9 ? 2025 : 2026;
  return {
    month: `${year}-${String(month).padStart(2, '0')}`,
    income: i === 5 ? 155000 : 10000 * i,
    expense: 5000 * i,
  };
});

@Component({
  imports: [UiMonthBars],
  template: `<ui-month-bars
    [months]="months"
    title="Recettes et dépenses par mois"
    [compact]="compact()"
  />`,
})
class Host {
  months = MONTHS;
  compact = signal(false);
}

describe('UiMonthBars', () => {
  function create(compact = false) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.compact.set(compact);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('choisit un pas rond', () => {
    expect(niceStep(155000)).toBe(50000);
    expect(niceStep(0)).toBe(1000);
    expect(niceStep(7000)).toBe(2000);
  });

  it('dessine douze mois avec graduations en k et abréviations sur ordinateur', () => {
    const { root } = create();
    const groups = root.querySelectorAll('svg g[role="img"]');
    expect(groups.length).toBe(12);
    expect(groups[0].textContent).toContain('sept.');
    expect(groups[0].getAttribute('aria-label')).toContain('septembre 2025');
    expect(root.querySelector('svg')!.textContent).toContain('150 k');
  });

  it('met des initiales au téléphone', () => {
    const { root } = create(true);
    expect(root.querySelectorAll('svg g[role="img"]')[0].textContent!.trim()).toBe('S');
  });

  it('donne le montant exact au clavier ou au toucher', () => {
    const { fixture, root } = create();
    root.querySelectorAll<SVGGElement>('svg g[role="img"]')[5].dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(root.querySelector('[aria-live]')!.textContent!.replace(/\s/g, ' ')).toContain(
      'Recettes : 155 000 MRU',
    );
  });

  it('a une alternative texte : le tableau des douze mois, affichable', () => {
    const { fixture, root } = create();
    const rows = root.querySelectorAll('table tbody tr');
    expect(rows.length).toBe(12);
    expect(rows[5].textContent!.replace(/\s/g, ' ')).toContain('155 000');
    expect(root.querySelector('table')!.className).toContain('sr-only');
    // Masqué, le tableau ne prend pas toute la largeur : sinon la page déborde (widths.spec.ts).
    expect(root.querySelector('table')!.className).not.toContain('w-full');
    root.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    expect(root.querySelector('table')!.className).not.toContain('sr-only');
  });

  it('est accessible', async () => {
    await verifyAccessibility(create().root);
  });
});
