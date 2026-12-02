import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiStatusPill, statusLabel } from './status-pill';

@Component({
  imports: [UiStatusPill],
  template: `
    <ui-status-pill id="pending" status="PENDING" />
    <ui-status-pill id="validated" status="VALIDATED" />
    <ui-status-pill id="rejected" status="REJECTED" />
    <ui-status-pill id="cancelled" status="CANCELLED" />
    <ui-status-pill id="custom" status="VALIDATED" text="Contre-passation" />
  `,
})
class Host {}

describe('UiStatusPill', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('dit l’état en toutes lettres, avec sa couleur', () => {
    const root = create();
    expect(root.querySelector('#pending')!.textContent).toBe('À valider');
    expect(root.querySelector('#pending')!.className).toContain('bg-warning-bg');
    expect(root.querySelector('#validated')!.textContent).toBe('Validée');
    expect(root.querySelector('#rejected')!.textContent).toBe('Rejetée');
    expect(root.querySelector('#rejected')!.className).toContain('text-error');
    expect(root.querySelector('#cancelled')!.textContent).toBe('Annulée');
    expect(root.querySelector('#custom')!.textContent).toBe('Contre-passation');
    expect(statusLabel('PENDING')).toBe('À valider');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create());
  });
});
