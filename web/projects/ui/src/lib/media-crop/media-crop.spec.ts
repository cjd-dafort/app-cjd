import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Crop, Ratio } from '../media.models';
import { verifyAccessibility } from '../testing/axe';
import { CropFrame, MediaCrop } from './media-crop';
import { centeredZone, computeZone, zoneMaximum, zoomDeZone, zoomMaximum } from './crop-geometry';

const parts: Record<Ratio, number> = { '16:9': 9 / 16, '3:2': 2 / 3, '1:1': 1 };

describe('géométrie du recadrage', () => {
  it('la zone maximale suit le format de l’emplacement (16:9, 3:2, 1:1)', () => {
    expect(zoneMaximum(4000, 3000, '16:9')).toEqual({ w: 4000, h: 2250 });
    expect(zoneMaximum(4000, 3000, '3:2')).toEqual({ w: 4000, h: 2667 });
    expect(zoneMaximum(2000, 4000, '3:2')).toEqual({ w: 2000, h: 1333 });
    expect(zoneMaximum(4000, 3000, '1:1')).toEqual({ w: 3000, h: 3000 });
  });

  it('garde toujours le format à un pixel près et reste dans l’image', () => {
    for (const ratio of ['16:9', '3:2', '1:1'] as const) {
      for (const zoom of [1, 1.37, 2, 3]) {
        for (const [x, y] of [
          [-50, -50],
          [100, 100],
          [9999, 9999],
        ]) {
          const z = computeZone(4000, 3000, ratio, zoom, x, y);
          expect(Math.abs(z.h - z.w * parts[ratio])).toBeLessThanOrEqual(1);
          expect(z.x).toBeGreaterThanOrEqual(0);
          expect(z.y).toBeGreaterThanOrEqual(0);
          expect(z.x + z.w).toBeLessThanOrEqual(4000);
          expect(z.y + z.h).toBeLessThanOrEqual(3000);
          expect(z.w).toBeGreaterThanOrEqual(32);
        }
      }
    }
  });

  it('borne le zoom à 300 %, ou moins pour garder 32 px de large', () => {
    expect(zoomMaximum(4000, 3000, '3:2')).toBe(3);
    expect(zoomMaximum(64, 64, '1:1')).toBe(2);
  });

  it('retrouve le zoom d’une zone enregistrée', () => {
    const zone: Crop = { x: 100, y: 50, w: 2000, h: 1333 };
    expect(zoomDeZone(4000, 3000, '3:2', zone)).toBeCloseTo(2, 5);
    expect(zoomDeZone(4000, 3000, '3:2', { x: 0, y: 0, w: 4000, h: 2667 })).toBe(1);
  });
});

describe('MediaCrop', () => {
  let fixture: ComponentFixture<MediaCrop>;
  let valid: Record<string, Crop | null>[];
  let canceled: number;

  function open(frames: CropFrame[], width = 4000, height = 3000, note: string | null = null) {
    fixture = TestBed.createComponent(MediaCrop);
    fixture.componentRef.setInput('source', '/api/admin/media/abc/preview');
    fixture.componentRef.setInput('width', width);
    fixture.componentRef.setInput('height', height);
    fixture.componentRef.setInput('frames', frames);
    fixture.componentRef.setInput('note', note);
    valid = [];
    canceled = 0;
    fixture.componentInstance.validate.subscribe((z) => valid.push(z));
    fixture.componentInstance.cancel.subscribe(() => canceled++);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const one = (ratio: Ratio, initial: Crop | null = null, label = `Carte · ${ratio}`) =>
    open([{ id: 'crop', label, ratio, initial }]);

  const scene = () => fixture.nativeElement.querySelector('[data-testid=scene]') as HTMLElement;
  const cursor = () => fixture.nativeElement.querySelector('input[type=range]') as HTMLInputElement;
  const button = (name: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) =>
        (b as HTMLElement).textContent?.trim() === name ||
        (b as HTMLElement).getAttribute('aria-label') === name,
    ) as HTMLButtonElement;

  function zoomTo(percent: number) {
    cursor().value = String(percent);
    cursor().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function apply(id = 'crop'): Crop | null {
    button('Appliquer le recadrage').click();
    return valid[valid.length - 1][id];
  }

  // ------------------------------------------------------------------ US1

  it('US1-1 : le cadre suit le format de l’emplacement et le nomme', () => {
    one('16:9', null, 'Bannière d’accueil · 16:9');
    expect(scene().style.aspectRatio).toBe('16 / 9');
    expect(fixture.nativeElement.textContent).toContain('Bannière d’accueil · 16:9');

    one('3:2', null, 'Image d’une actualité · 3:2');
    expect(scene().style.aspectRatio).toBe('3 / 2');
    expect(fixture.nativeElement.textContent).toContain('Image d’une actualité · 3:2');
  });

  it('US1-2 : zoom gradué de 100 à 300 %, la valeur et les deux aperçus suivent', () => {
    one('3:2');
    expect(cursor().min).toBe('100');
    expect(cursor().max).toBe('300');
    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 100 %');
    const large = () =>
      (fixture.nativeElement.querySelector('[data-testid=preview-large] img') as HTMLElement).style
        .width;
    const small = () =>
      (fixture.nativeElement.querySelector('[data-testid=preview-small] img') as HTMLElement).style
        .width;
    const before = [large(), small()];

    zoomTo(200);

    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 200 %');
    expect([large(), small()]).not.toEqual(before);
    expect(large()).toBe('200%'); // la zone fait la moitié de la largeur de l'image
    const zone = apply()!;
    expect(zone.w).toBe(2000);
    expect(Math.abs(zone.h - (zone.w * 2) / 3)).toBeLessThanOrEqual(1);
    // Zoom autour du centre : la zone reste centrée.
    expect(zone.x).toBe(1000);
  });

  it('US1-2 : le déplacement met aussi les aperçus à jour', () => {
    one('3:2', { x: 1000, y: 500, w: 2000, h: 1333 });
    const left = () =>
      (fixture.nativeElement.querySelector('[data-testid=preview-small] img') as HTMLElement).style
        .insetInlineStart;
    const before = left();

    button('Déplacer à gauche').click();
    fixture.detectChanges();

    expect(left()).not.toBe(before);
  });

  it('US1-4 : restitue zoom et position d’un cadrage enregistré', () => {
    const zone = { x: 1200, y: 600, w: 2000, h: 1333 };
    one('3:2', zone);

    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 200 %');
    expect(apply()).toEqual(zone);
  });

  it('US1-5 : « Annuler », « Retour » et Échap ne valident rien', () => {
    one('3:2');

    button('Annuler').click();
    button('Retour, sans enregistrer').click();
    (fixture.nativeElement.firstElementChild as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    );

    expect(canceled).toBe(3);
    expect(valid).toEqual([]);
  });

  it('portrait : cadre rond, aide remplacée et aperçu fourni par l’écran (SPEC 033)', () => {
    const element = one('1:1');
    fixture.componentRef.setInput('round', true);
    fixture.componentRef.setInput('help', 'Aide d’essai.');
    fixture.detectChanges();

    expect(element.querySelector('[data-testid=round-frame]')).not.toBeNull();
    expect(element.textContent).toContain('Aide d’essai.');
  });

  it('Échap ne sort pas du recadrage : la fiche derrière reste ouverte', () => {
    const element = one('1:1');
    let outside = 0;
    element.addEventListener('keydown', () => outside++);

    (element.firstElementChild as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );

    expect(canceled).toBe(1);
    expect(outside).toBe(0);
  });

  it('un cadrage laissé au centrage automatique part en null', () => {
    one('3:2');
    expect(apply()).toBeNull();
  });

  it('FR-010 : « Image trop petite » si la zone fait moins de 960 px, sans bloquer', () => {
    one('3:2', null);
    expect(fixture.nativeElement.querySelector('[data-testid=too-small]')).toBeNull();

    zoomTo(300); // 4000 / 3 = 1333 px : encore net
    expect(fixture.nativeElement.querySelector('[data-testid=too-small]')).toBeNull();

    open([{ id: 'crop', label: 'Carte · 3:2', ratio: '3:2', initial: null }], 800, 600);
    const message = fixture.nativeElement.querySelector('[data-testid=too-small]') as HTMLElement;
    expect(message.textContent).toContain('Image trop petite, elle peut paraître floue');
    expect(message.closest('[role=status]')).not.toBeNull();
    expect(apply()).toBeNull(); // l'enregistrement reste possible
  });

  // ------------------------------------------------------------------ US2

  it('US2-1 : les boutons de direction déplacent l’image d’un pas (1 %) dans leur sens', () => {
    one('3:2', { x: 1000, y: 500, w: 2000, h: 1333 });

    button('Déplacer à gauche').click(); // l'image va à gauche : on voit plus à droite
    fixture.detectChanges();
    expect(apply()).toMatchObject({ x: 1040, y: 500 });
    button('Déplacer vers le haut').click();
    fixture.detectChanges();
    expect(apply()).toMatchObject({ x: 1040, y: 530 });
    button('Déplacer à droite').click();
    button('Déplacer vers le bas').click();
    fixture.detectChanges();
    expect(apply()).toMatchObject({ x: 1000, y: 500 });
    expect(button('Déplacer à gauche').className).toContain('h-11'); // zone tactile ≥ 44 px
  });

  it('US2-4 : les directions restent physiques dans une page en arabe', () => {
    document.documentElement.setAttribute('dir', 'rtl');
    try {
      one('3:2', { x: 1000, y: 500, w: 2000, h: 1333 });
      button('Déplacer à gauche').click();
      fixture.detectChanges();
      expect(apply()).toMatchObject({ x: 1040 });
      expect(
        (fixture.nativeElement.querySelector('[aria-label="Déplacer l’image"]') as HTMLElement).dir,
      ).toBe('ltr');
    } finally {
      document.documentElement.removeAttribute('dir');
    }
  });

  it('US2-2 : « Centrer » garde le zoom et centre', () => {
    one('3:2', { x: 0, y: 0, w: 2000, h: 1333 });

    button('Centrer').click();
    fixture.detectChanges();

    expect(apply()).toEqual(centeredZone(4000, 3000, '3:2', 2));
  });

  it('US2-3 : « Réinitialiser » revient au zoom 100 % centré', () => {
    one('3:2', { x: 0, y: 0, w: 2000, h: 1333 });

    button('Réinitialiser').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 100 %');
    expect(apply()).toBeNull();
  });

  it('clavier : flèches (1 %), Maj + flèche (10 %), + et − pour zoomer', () => {
    one('3:2', { x: 1000, y: 500, w: 2000, h: 1333 });

    scene().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    expect(apply()).toMatchObject({ x: 1040 });
    scene().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));
    fixture.detectChanges();
    expect(apply()).toMatchObject({ x: 640 });

    scene().dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 210 %');
    for (let i = 0; i < 30; i++) {
      scene().dispatchEvent(new KeyboardEvent('keydown', { key: '-' }));
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 100 %');
  });

  it('glisser : l’image suit le pointeur, converti en pixels de l’original', () => {
    one('3:2', { x: 1000, y: 500, w: 2000, h: 1333 });
    scene().getBoundingClientRect = () =>
      ({ width: 400, height: 266.6, left: 0, top: 0 }) as DOMRect;

    scene().dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
    scene().dispatchEvent(new PointerEvent('pointermove', { clientX: 140, clientY: 100 }));
    scene().dispatchEvent(new PointerEvent('pointerup'));
    fixture.detectChanges();

    // 40 px d'écran sur 400 = 10 % de la zone (2000) = 200 px : l'image va à droite, la zone recule.
    expect(apply()).toMatchObject({ x: 800, y: 500 });
    scene().dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 300 }));
    expect(apply()).toMatchObject({ x: 800, y: 500 });
  });

  // ------------------------------------------------------------------ US3

  it('US3-1/3 : deux onglets, chacun son cadrage, enregistrés ensemble', () => {
    open([
      { id: 'crop', label: 'Carte · 3:2', ratio: '3:2', initial: null },
      {
        id: 'featuredCrop',
        label: 'Mise en avant · 16:9',
        ratio: '16:9',
        initial: null,
        within: 'crop',
      },
    ]);
    const tabs = Array.from(fixture.nativeElement.querySelectorAll('[role=tab]')) as HTMLElement[];
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Carte · 3:2', 'Mise en avant · 16:9']);

    zoomTo(200);
    tabs[1].click();
    fixture.detectChanges();
    expect(scene().style.aspectRatio).toBe('16 / 9');
    // Non touché, le 16:9 est pris dans la carte (zone de 2000 px de large) : zoom 200 %.
    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 200 %');
    zoomTo(150);
    tabs[0].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('label').textContent).toContain('Zoom · 200 %');

    button('Appliquer le recadrage').click();
    const result = valid[0];
    expect(result['crop']!.w).toBe(2000);
    expect(result['featuredCrop']!.w).toBe(2667);
    expect(Math.abs(result['featuredCrop']!.h - (2667 * 9) / 16)).toBeLessThanOrEqual(1);
  });

  it('revue sécurité : la mise en avant non touchée suit la carte et part en null', () => {
    open([
      { id: 'crop', label: 'Carte · 3:2', ratio: '3:2', initial: null },
      {
        id: 'featuredCrop',
        label: 'Mise en avant · 16:9',
        ratio: '16:9',
        initial: null,
        within: 'crop',
      },
    ]);
    zoomTo(200);
    button('Déplacer à droite').click(); // la carte se décale : la mise en avant suit
    fixture.detectChanges();

    button('Appliquer le recadrage').click();
    expect(valid[0]['featuredCrop']).toBeNull();
    expect(valid[0]['crop']!.x).toBe(960);
  });

  it('PC : fil d’Ariane « rubrique › Recadrer » et coche sur « Appliquer »', () => {
    one('16:9', null, 'Bannière d’accueil · 16:9');
    fixture.componentRef.setInput('breadcrumb', 'Page d’accueil');
    fixture.detectChanges();

    expect(
      (
        fixture.nativeElement.querySelector('[data-testid=breadcrumb]') as HTMLElement
      ).textContent?.trim(),
    ).toBe('Page d’accueil › Recadrer');
    const applyButtons = Array.from(fixture.nativeElement.querySelectorAll('button')).filter((b) =>
      (b as HTMLElement).textContent?.includes('Appliquer le recadrage'),
    ) as HTMLElement[];
    expect(applyButtons[0].querySelector('svg path')?.getAttribute('d')).toBe('M5 12l5 5L20 7');
  });

  it('US3-2 : un seul format sans onglets, avec la mention transmise', () => {
    open(
      [{ id: 'crop', label: 'Carte · 3:2', ratio: '3:2', initial: null }],
      4000,
      3000,
      'Mettez l’action en avant pour régler aussi le grand format (16:9).',
    );

    expect(fixture.nativeElement.querySelector('[role=tablist]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid=note]').textContent).toContain(
      'grand format (16:9)',
    );
  });

  // ------------------------------------------------------------------ accessibilité

  it('est accessible : dialogue nommé, zoom libellé, scène focalisable, axe sans violation', async () => {
    const root = open([
      { id: 'crop', label: 'Carte · 3:2', ratio: '3:2', initial: null },
      { id: 'featuredCrop', label: 'Mise en avant · 16:9', ratio: '16:9', initial: null },
    ]);

    const dialog = root.querySelector('[role=dialog]') as HTMLElement;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(root.querySelector('#' + dialog.getAttribute('aria-labelledby'))?.textContent).toContain(
      'Recadrer',
    );
    expect(root.querySelector(`label[for="${cursor().id}"]`)?.textContent).toContain('Zoom');
    expect(scene().getAttribute('tabindex')).toBe('0');
    expect(
      root.querySelector('#' + scene().getAttribute('aria-describedby'))?.textContent,
    ).toContain('flèches');
    await verifyAccessibility(root);
  });
});
