import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiMonthPicker, UiPickableMonth } from './month-picker';

const MONTHS: UiPickableMonth[] = [
  { label: 'sept.', name: 'septembre', state: 'PAID' },
  { label: 'oct.', name: 'octobre', state: 'PARTIAL', remaining: '200' },
  { label: 'nov.', name: 'novembre', state: 'DUE' },
  { label: 'déc.', name: 'décembre', state: 'UPCOMING' },
  { label: 'janv.', name: 'janvier', state: 'NOT_OWED' },
  { label: 'févr.', name: 'février', state: 'EXEMPT' },
];

describe('UiMonthPicker', () => {
  let fixture: ComponentFixture<UiMonthPicker>;

  beforeEach(() => {
    fixture = TestBed.createComponent(UiMonthPicker);
    fixture.componentRef.setInput('months', MONTHS);
    fixture.componentRef.setInput('label', 'Mois de l’exercice');
    fixture.componentRef.setInput('selected', [2]);
    fixture.detectChanges();
  });

  const button = (index: number) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`#month-${index}`)!;

  it('écrit l’état de chaque mois et annonce le choix', async () => {
    expect(button(1).textContent).toContain('reste 200');
    expect(button(1).textContent).toContain('(octobre)');
    expect(button(2).getAttribute('aria-pressed')).toBe('true');
    expect(button(3).textContent).toContain('à venir');
    await verifyAccessibility(fixture.nativeElement as HTMLElement);
  });

  it('ajoute et retire un mois en gardant l’ordre', () => {
    button(3).click();
    button(1).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()).toEqual([1, 2, 3]);
    expect(button(3).textContent).toContain('avance');
    button(2).click();
    expect(fixture.componentInstance.selected()).toEqual([1, 3]);
  });

  it('ne laisse pas choisir un mois payé, exempté ou non concerné', () => {
    for (const index of [0, 4, 5]) {
      expect(button(index).disabled).toBe(true);
      expect(button(index).getAttribute('aria-pressed')).toBeNull();
    }
    expect(button(0).textContent).toContain('payé');
    expect(button(4).textContent).toContain('(janvier, non concerné)');
    expect(button(5).textContent).toContain('(février, exempté)');
  });
});
