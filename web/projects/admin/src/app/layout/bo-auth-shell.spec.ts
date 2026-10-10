import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoAuthShell } from './bo-auth-shell';

@Component({
  imports: [BoAuthShell],
  template: `<bo-auth-shell
    ><h1>Connexion</h1>
    <p>Contenu de la page</p></bo-auth-shell
  >`,
})
class Host {}

/** Spec 017, US1 — mise en page des écrans hors coque : en-tête mobile, panneau d'accroche desktop. */
describe('BoAuthShell', () => {
  function render(): HTMLElement {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('projette le contenu de la page dans un seul repère principal avec un seul h1', () => {
    const page = render();
    expect(page.querySelectorAll('main')).toHaveLength(1);
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('main')!.textContent).toContain('Contenu de la page');
  });

  it('affiche le panneau d’accroche de la maquette desktop et l’en-tête de la maquette mobile', () => {
    const page = render();
    const text = page.textContent ?? '';
    expect(text).toContain('Le site du club, entre les mains du bureau.');
    expect(text).toContain('Accès réservé aux membres du bureau du C.J.D.');
    expect(text).toContain('Backoffice du C.J.D');
    expect(text).toContain('Accès réservé aux membres du bureau.');
  });

  it('bascule à 1024 px : grille 560 px | reste, panneau masqué en dessous, contenu limité à 440 px', () => {
    const page = render();
    const grid = page.querySelector('[data-testid=auth-grid]') as HTMLElement;
    expect(grid.className).toContain('lg:grid-cols-[560px_minmax(0,1fr)]');
    expect((page.querySelector('[data-testid=auth-panel]') as HTMLElement).className).toContain(
      'lg:flex',
    );
    expect((page.querySelector('[data-testid=auth-mobile]') as HTMLElement).className).toContain(
      'lg:hidden',
    );
    expect((page.querySelector('main') as HTMLElement).className).toContain('lg:w-[440px]');
  });

  it('n’utilise aucune propriété physique : la mise en page se retourne avec dir="rtl"', () => {
    const html = render().innerHTML;
    expect(html).not.toMatch(/\b(ml|mr|pl|pr|left|right)-|text-(left|right)/);
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(render());
  });
});
