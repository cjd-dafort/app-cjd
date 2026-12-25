import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiBadge } from './badge';

@Component({
  imports: [UiBadge],
  template: `
    <ui-badge id="count" shape="count" tone="gold">3</ui-badge>
    <ui-badge id="small" shape="count" size="sm" tone="error">2</ui-badge>
    <ui-badge id="status" tone="warning">2 à compléter</ui-badge>
    <ui-badge id="ok" tone="success">Publié</ui-badge>
    <ui-badge id="draft" tone="neutral">Brouillon</ui-badge>
    <ui-badge id="cards" tone="error-soft">Cartes</ui-badge>
  `,
})
class Host {}

describe('UiBadge', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche le contenu projeté', () => {
    const root = create();
    expect(root.querySelector('#count')!.textContent).toBe('3');
    expect(root.querySelector('#status')!.textContent).toBe('2 à compléter');
  });

  it('applique forme et teinte par les jetons', () => {
    const root = create();
    expect(root.querySelector('#count')!.className).toContain('bg-gold');
    expect(root.querySelector('#count')!.className).toContain('rounded-full');
    expect(root.querySelector('#small')!.className).toContain('bg-error');
    expect(root.querySelector('#small')!.className).toContain('min-w-[18px]');
    expect(root.querySelector('#status')!.className).toContain('bg-warning-bg');
    expect(root.querySelector('#ok')!.className).toContain('text-success');
    expect(root.querySelector('#cards')!.className).toContain('bg-error-bg');
    // Ton neutre de la maquette (« Brouillon », BO-Mobile-Actions) : gris-bleu, pas le beige des bordures.
    expect(root.querySelector('#draft')!.className).toContain('bg-neutral-bg');
    expect(root.querySelector('#draft')!.className).toContain('text-neutral');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create());
  });
});
