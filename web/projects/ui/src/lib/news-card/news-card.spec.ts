import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiNewsCard, UiNewsCardContent } from './news-card';

const CARD: UiNewsCardContent = {
  isoDate: '2026-08-24',
  date: '24 août 2026',
  title: 'La rentrée',
  summary: 'Un résumé.',
  cover: null,
};

describe('UiNewsCard', () => {
  function create(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(UiNewsCard);
    fixture.componentRef.setInput('card', CARD);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('montre la date, le titre et le résumé', async () => {
    const root = create();
    expect(root.querySelector('time')!.getAttribute('datetime')).toBe('2026-08-24');
    expect(root.querySelector('h3')!.textContent).toContain('La rentrée');
    expect(root.textContent).toContain('Un résumé.');
    expect(root.querySelector('a, [data-photo-missing]')).toBeNull();
    await verifyAccessibility(root);
  });

  it('sur le site, le titre est un lien avec « Lire l’actualité » ; en aperçu, un repère de photo', () => {
    const site = create({ href: '/fr/actualites/x', readLabel: 'Lire l’actualité' });
    expect(site.querySelector('h3 a')!.getAttribute('href')).toBe('/fr/actualites/x');
    expect(site.textContent).toContain('Lire l’actualité');
    const preview = create({ labelPhotoMissing: 'Aucune photo' });
    expect(preview.querySelector('[data-photo-missing]')!.textContent).toContain('Aucune photo');
  });
});
