import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoCardShell } from './bo-card-shell';

@Component({
  imports: [BoCardShell],
  template: `<bo-card-shell
    ><h1>Titre</h1>
    <p>Contenu</p></bo-card-shell
  >`,
})
class Host {}

/** SPEC 001.1 : coque autonome des planches de mot de passe (marque, carte, un seul repère `main`). */
describe('BoCardShell', () => {
  function render(): HTMLElement {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('pose un seul repère main, la marque et le contenu projeté, sans menu', () => {
    const page = render();
    expect(page.querySelectorAll('main')).toHaveLength(1);
    expect(page.textContent).toContain('C.J.D. · Backoffice');
    expect(page.querySelector('main h1')!.textContent).toBe('Titre');
    expect(page.querySelector('nav')).toBeNull();
  });

  it('met le contenu dans une carte de 440 px à partir de 1024 px', () => {
    const page = render();
    expect(page.querySelector('main')!.className).toContain('max-w-110');
    expect(page.querySelector('main > div')!.className).toContain('lg:p-8');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(render());
  });
});
