import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiHeroBanner } from './hero-banner';

async function render(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(UiHeroBanner);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('UiHeroBanner', () => {
  it('met le mot en or et donne un repère aux textes vides', async () => {
    const root = await render({
      heading: 'Aidons chaque élève à réussir',
      highlightedWord: 'réussir',
      placeholder: '[À CONFIRMER]',
      embedded: true,
    });

    expect(root.querySelector('.text-gold')?.textContent).toBe('réussir');
    expect(root.textContent).toContain('[À CONFIRMER]');
    expect(root.querySelector('h1')).toBeNull();
    await verifyAccessibility(root);
  });

  it('sur le site, le titre est un h1 et les boutons sont des liens', async () => {
    const root = await render({
      heading: 'Titre',
      placeholder: '…',
      primaryHref: '/fr#donation',
    });

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Titre');
    expect(root.querySelector('#hero-button-principal')?.getAttribute('href')).toBe('/fr#donation');
  });
});
