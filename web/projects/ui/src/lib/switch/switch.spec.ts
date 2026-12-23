import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiSwitch } from './switch';

@Component({
  imports: [UiSwitch],
  template: `
    <label>
      <span id="name">Visible sur le site</span>
      <span id="hint">Masqué du site, gardé ici.</span>
      <ui-switch inputId="visible" labelledBy="name" describedBy="hint" [(checked)]="on" />
    </label>
  `,
})
class Host {
  readonly on = signal(true);
}

describe('UiSwitch', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    return { fixture, root, input: root.querySelector('#visible') as HTMLInputElement };
  }

  it('suit la valeur et la renvoie au clic', () => {
    const { fixture, input } = create();
    expect(input.getAttribute('role')).toBe('switch');
    expect(input.checked).toBe(true);

    input.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.on()).toBe(false);
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create().root);
  });
});
