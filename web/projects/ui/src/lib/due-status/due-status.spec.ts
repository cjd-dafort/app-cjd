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

  it('ajoute une précision après le statut', () => {
    const fixture = TestBed.createComponent(UiDueStatusPill);
    fixture.componentRef.setInput('status', 'LATE');
    fixture.componentRef.setInput('detail', '1 000 MRU');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe(
      'En retard · 1 000 MRU',
    );
  });

  it('nomme chaque statut', () => {
    expect(dueStatusLabel('UP_TO_DATE')).toBe('À jour');
    expect(dueStatusLabel('UNKNOWN_AMOUNT')).toBe('Montant à confirmer');
    expect(dueStatusLabel('EXEMPT')).toBe('Exempté');
  });
});
