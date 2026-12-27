import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiActionCard, UiActionCardContent, UiActionCardLayout, actionWhere } from './action-card';

const CARD: UiActionCardContent = {
  where: 'Dafort · 4 juillet 2026',
  title: 'Soutien au bac',
  description: 'Une description.',
  shortNote: 'Co-organisée',
  featured: false,
  photo: null,
  figures: [
    { value: '11 / 34', label: 'admis au bac', spoken: '11 sur 34' },
    { value: '23', label: 'candidats' },
  ],
};

describe('UiActionCard', () => {
  function create(card: Partial<UiActionCardContent> = {}, layout: UiActionCardLayout = 'auto') {
    const fixture = TestBed.createComponent(UiActionCard);
    fixture.componentRef.setInput('card', { ...CARD, ...card });
    fixture.componentRef.setInput('layout', layout);
    fixture.componentRef.setInput('figuresLabel', 'Résultats');
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('montre la mention courte et les chiffres ensemble (US2)', () => {
    const { root } = create();
    expect(root.querySelector('[data-short-note]')!.textContent!.trim()).toBe('Co-organisée');
    const values = Array.from(root.querySelectorAll('[data-figure]'), (d) => d.textContent!.trim());
    expect(values).toEqual(['11 / 34', '23']);
    expect(root.querySelector('dd.sr-only')!.textContent).toBe('11 sur 34');
    expect(root.querySelectorAll('[data-figure]')[1].getAttribute('aria-hidden')).toBeNull();
  });

  it('sans mention ni chiffre ni photo, rien à leur place', () => {
    const { root } = create({ shortNote: null, figures: [] });
    expect(root.querySelector('[data-short-note], dl, ui-image, [data-photo-missing]')).toBeNull();
  });

  it('format fixe : aucune classe dépendant de la fenêtre dans l’aperçu', () => {
    for (const layout of ['phone', 'desktop'] as const) {
      expect(create({ featured: true }, layout).root.innerHTML).not.toContain('lg:');
    }
    expect(create({ featured: true }).root.querySelector('article')!.className).toContain(
      'lg:grid-cols-2',
    );
  });

  it('cadre vide annoncé quand l’écran fournit un texte', () => {
    const { fixture, root } = create();
    fixture.componentRef.setInput('labelPhotoMissing', 'Aucune photo');
    fixture.detectChanges();
    expect(root.querySelector('[data-photo-missing]')!.textContent).toContain('Aucune photo');
  });

  it('« lieu · date », avec des chiffres occidentaux en arabe', () => {
    expect(actionWhere('Dafort', '2026-07-04', 'fr')).toBe('Dafort · 4 juillet 2026');
    expect(actionWhere(null, '2026-07-04', 'fr')).toBe('4 juillet 2026');
    expect(actionWhere('Dafort', null, 'fr')).toBe('Dafort');
    expect(actionWhere('دافورت', '2026-07-04', 'ar')).toMatch(/4 .+ 2026/);
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create().root);
  });
});
