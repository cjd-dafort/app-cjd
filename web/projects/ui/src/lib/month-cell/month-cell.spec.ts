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

  it('précise le reste d’un mois partiel et distingue un mois non concerné', async () => {
    const fixture = TestBed.createComponent(UiMonthCell);
    fixture.componentRef.setInput('state', 'PARTIAL');
    fixture.componentRef.setInput('month', 'oct.');
    fixture.componentRef.setInput('detail', 'reste 200 MRU');
    fixture.detectChanges();
    const cell = (fixture.nativeElement as HTMLElement).querySelector('span')!;
    expect(cell.getAttribute('aria-label')).toBe('oct. : Partiel, reste 200 MRU');
    fixture.componentRef.setInput('state', 'NOT_OWED');
    fixture.componentRef.setInput('detail', null);
    fixture.detectChanges();
    expect(cell.getAttribute('aria-label')).toBe('oct. : Non concerné');
    expect(cell.textContent?.trim()).toBe('/');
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
