import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiMonthCell, monthStateLabel } from './month-cell';

describe('UiMonthCell', () => {
  it('nomme le mois et son état, sans se fier à la couleur', async () => {
    const fixture = TestBed.createComponent(UiMonthCell);
    fixture.componentRef.setInput('state', 'DUE');
    fixture.componentRef.setInput('month', 'oct.');
    fixture.detectChanges();
    const cell = (fixture.nativeElement as HTMLElement).querySelector('span')!;
    expect(cell.getAttribute('aria-label')).toBe('oct. : Dû');
    expect(cell.textContent?.trim()).toBe('!');
    await verifyAccessibility(fixture.nativeElement as HTMLElement);
  });

  it('en légende, se masque au lecteur d’écran', () => {
    const fixture = TestBed.createComponent(UiMonthCell);
    fixture.componentRef.setInput('state', 'PAID');
    fixture.detectChanges();
    const cell = (fixture.nativeElement as HTMLElement).querySelector('span')!;
    expect(cell.getAttribute('aria-hidden')).toBe('true');
    expect(monthStateLabel('UPCOMING')).toBe('À venir');
  });
});
