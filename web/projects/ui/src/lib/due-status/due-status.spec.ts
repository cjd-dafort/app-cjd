import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiDueStatusPill, dueStatusLabel } from './due-status';

describe('UiDueStatusPill', () => {
  it('affiche le libellé du statut et reste accessible', async () => {
    const fixture = TestBed.createComponent(UiDueStatusPill);
    fixture.componentRef.setInput('status', 'LATE');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent?.trim()).toBe('En retard');
    expect(element.querySelector('span')?.className).toContain('text-error');
    await verifyAccessibility(element);
  });

  it('nomme chaque statut', () => {
    expect(dueStatusLabel('UP_TO_DATE')).toBe('À jour');
    expect(dueStatusLabel('UNKNOWN_AMOUNT')).toBe('Montant à confirmer');
    expect(dueStatusLabel('EXEMPT')).toBe('Exempté');
  });
});
