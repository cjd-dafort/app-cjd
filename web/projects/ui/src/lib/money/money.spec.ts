import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiMoney } from './money';

@Component({
  imports: [UiMoney],
  template: `<div [attr.dir]="dir">
    <p id="with-unit"><ui-money [value]="588000" unit="MRU" /></p>
    <p id="without"><ui-money [value]="1200" /></p>
  </div>`,
})
class Host {
  dir = 'ltr';
}

describe('UiMoney', () => {
  function create(dir = 'ltr') {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.dir = dir;
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('isole le seul nombre ; la devise suit dans le sens de la page', () => {
    const root = create();
    const number = root.querySelector('#with-unit bdi')!;
    expect(number.getAttribute('dir')).toBe('ltr');
    expect(number.textContent!.replace(/\s/g, ' ')).toBe('588 000');
    expect(root.querySelector('#with-unit span')!.textContent).toBe('MRU');
    expect(root.querySelector('#with-unit')!.textContent!.replace(/\s/g, ' ').trim()).toBe(
      '588 000 MRU',
    );
    // Une seule espace (insécable) entre le nombre et la devise.
    expect(root.querySelector('#with-unit')!.textContent).toMatch(/000\u00a0MRU/);
  });

  it('sans devise : le nombre seul', () => {
    const root = create();
    expect(root.querySelector('#without span')).toBeNull();
    expect(root.querySelector('#without')!.textContent!.replace(/\s/g, ' ').trim()).toBe('1 200');
  });

  it('est accessible, aussi de droite à gauche', async () => {
    await verifyAccessibility(create());
    await verifyAccessibility(create('rtl'));
  });
});
