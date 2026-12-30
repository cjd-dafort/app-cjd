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
  });

  const PHOTO = {
    src: '/media/x.jpg',
    srcsetWebp: '',
    srcsetJpeg: '',
    width: 960,
    height: 640,
    alt: 'Une classe',
    missingAlt: false,
  };

  it('à la une : photo 16:9 puis texte, côte à côte sur ordinateur (SPEC 008.3, US1)', () => {
    const { root } = create({ featured: true, photo: PHOTO });
    const article = root.querySelector('article')!;
    expect(article.className).toContain('lg:grid-cols-[minmax(0,8fr)_minmax(0,7fr)]');
    // La photo précède le texte dans la page : au-dessus au téléphone, à droite en arabe par le sens d'écriture.
    expect(article.firstElementChild!.querySelector('img')).not.toBeNull();
    expect(article.firstElementChild!.className).toContain('aspect-video');
  });

  it('à la une : la photo garde sa colonne et le repère de description reste visible', () => {
    const fixture = create({ featured: true, photo: { ...PHOTO, alt: '', missingAlt: true } });
    const frame = fixture.root.querySelector('article')!.firstElementChild!;
    expect(frame.className).toContain('w-full');
    expect(frame.className).toContain('[&_p]:absolute');
  });

  it('à la une : le texte reste centré, mention et chiffres compris', () => {
    const { root } = create({ featured: true, photo: PHOTO });
    for (const selector of ['[data-short-note]', 'dl']) {
      expect(root.querySelector(selector)!.className).not.toContain('mt-auto');
    }
  });

  it('à la une sans photo : le texte garde toute la largeur', () => {
    const { root } = create({ featured: true });
    expect(root.querySelector('article')!.className).not.toContain('grid-cols');
  });

  it('sans à la une : la carte reste une carte ordinaire (SPEC 008.3, US1.3)', () => {
    const { root } = create({ photo: PHOTO });
    expect(root.querySelector('article')!.className).not.toContain('grid-cols');
    expect(root.querySelector('article')!.firstElementChild!.className).not.toContain(
      'aspect-video',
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
