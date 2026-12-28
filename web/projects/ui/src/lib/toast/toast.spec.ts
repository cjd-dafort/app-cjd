import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiToast } from './toast';

describe('UiToast', () => {
  function create(message: string | null, actionLabel: string | null = null) {
    const fixture = TestBed.createComponent(UiToast);
    fixture.componentRef.setInput('message', message);
    fixture.componentRef.setInput('actionLabel', actionLabel);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('garde sa zone d’annonce même sans message', () => {
    const { root } = create(null);

    expect(root.querySelector('[role="status"]')).not.toBeNull();
    expect(root.querySelector('button')).toBeNull();
  });

  it('propose l’action et signale le survol et le focus', () => {
    const { fixture, root } = create('Dépense validée.', 'Annuler');
    const events: unknown[] = [];
    fixture.componentInstance.action.subscribe(() => events.push('action'));
    fixture.componentInstance.hold.subscribe((held) => events.push(held));
    const button = root.querySelector('button')!;

    button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    button.click();
    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

    expect(button.textContent?.trim()).toBe('Annuler');
    expect(events).toEqual([true, 'action', false]);
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create('Dépense validée.', 'Annuler').root);
  });
});
