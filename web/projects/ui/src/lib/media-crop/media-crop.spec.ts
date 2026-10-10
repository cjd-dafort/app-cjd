import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Crop } from '../media.models';
import { verifyAccessibility } from '../testing/axe';
import { MediaCrop } from './media-crop';
import { computeZone, zoneMaximum, zoomDeZone } from './crop-geometry';

describe('géométrie du recadrage', () => {
  it('la zone maximale suit le ratio de l’emplacement', () => {
    expect(zoneMaximum(4000, 3000, '3:2')).toEqual({ w: 4000, h: 2667 });
    expect(zoneMaximum(2000, 4000, '3:2')).toEqual({ w: 2000, h: 1333 });
    expect(zoneMaximum(4000, 3000, '1:1')).toEqual({ w: 3000, h: 3000 });
  });

  it('garde toujours le ratio à un pixel près et reste dans l’image', () => {
    for (const ratio of ['3:2', '1:1'] as const) {
      for (const zoom of [1, 1.37, 2, 3.9]) {
        for (const [x, y] of [
          [-50, -50],
          [100, 100],
          [9999, 9999],
        ]) {
          const z = computeZone(4000, 3000, ratio, zoom, x, y);
          const expected = ratio === '3:2' ? (z.w * 2) / 3 : z.w;
          expect(Math.abs(z.h - expected)).toBeLessThanOrEqual(1);
          expect(z.x).toBeGreaterThanOrEqual(0);
          expect(z.y).toBeGreaterThanOrEqual(0);
          expect(z.x + z.w).toBeLessThanOrEqual(4000);
          expect(z.y + z.h).toBeLessThanOrEqual(3000);
          expect(z.w).toBeGreaterThanOrEqual(32);
        }
      }
    }
  });

  it('retrouve le zoom d’une zone enregistrée', () => {
    const zone: Crop = { x: 100, y: 50, w: 2000, h: 1333 };
    expect(zoomDeZone(4000, 3000, '3:2', zone)).toBeCloseTo(2, 5);
    expect(zoomDeZone(4000, 3000, '3:2', { x: 0, y: 0, w: 4000, h: 2667 })).toBe(1);
  });
});

describe('MediaCrop', () => {
  let fixture: ComponentFixture<MediaCrop>;
  let valid: (Crop | null)[];
  let canceled: number;

  function open(ratio: '3:2' | '1:1', zoneInitial: Crop | null = null) {
    fixture = TestBed.createComponent(MediaCrop);
    fixture.componentRef.setInput('source', '/api/admin/media/abc/preview');
    fixture.componentRef.setInput('width', 4000);
    fixture.componentRef.setInput('height', 3000);
    fixture.componentRef.setInput('ratio', ratio);
    fixture.componentRef.setInput('zoneInitial', zoneInitial);
    valid = [];
    canceled = 0;
    fixture.componentInstance.validate.subscribe((z) => valid.push(z));
    fixture.componentInstance.cancel.subscribe(() => canceled++);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const frame = () => fixture.nativeElement.querySelector('[data-testid=frame]') as HTMLElement;
  const button = (name: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === name,
    ) as HTMLButtonElement;

  function save(): Crop {
    button('Enregistrer').click();
    return valid[valid.length - 1] as Crop;
  }

  it('propose d’abord la plus grande zone centrée au ratio imposé, en pixels de l’original', () => {
    open('3:2');

    expect(save()).toEqual({ x: 0, y: 167, w: 4000, h: 2667 });
    open('1:1');
    expect(save()).toEqual({ x: 500, y: 0, w: 3000, h: 3000 });
  });

  it('garde le ratio quand on zoome (3:2 puis 1:1)', () => {
    for (const ratio of ['3:2', '1:1'] as const) {
      open(ratio);
      const cursor = fixture.nativeElement.querySelector('input[type=range]') as HTMLInputElement;
      cursor.value = '2';
      cursor.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      const zone = save();
      expect(zone.w).toBeLessThan(3001);
      expect(Math.abs(zone.h - (ratio === '3:2' ? (zone.w * 2) / 3 : zone.w))).toBeLessThanOrEqual(
        1,
      );
      expect(zone.w).toBe(ratio === '3:2' ? 2000 : 1500);
    }
  });

  it('se déplace au clavier : flèches (1 %) et Maj + flèche (10 %)', () => {
    open('3:2', { x: 1000, y: 500, w: 2000, h: 1333 });

    frame().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    frame().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    expect(save()).toMatchObject({ x: 1040, y: 530 }); // 1 % de 4000 et de 3000

    frame().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }));
    fixture.detectChanges();
    expect(save().x).toBe(640); // 1040 − 10 % de 4000
  });

  it('zoome au clavier avec + et − (spec 017) en gardant le ratio, et reste dans les bornes', () => {
    open('3:2');
    const cursor = fixture.nativeElement.querySelector('input[type=range]') as HTMLInputElement;

    frame().dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    fixture.detectChanges();
    expect(Number(cursor.value)).toBeCloseTo(1.1, 5);
    const zoomed = save();
    expect(zoomed.w).toBeLessThan(4000);
    expect(Math.abs(zoomed.h - (zoomed.w * 2) / 3)).toBeLessThanOrEqual(1);

    frame().dispatchEvent(new KeyboardEvent('keydown', { key: '-' }));
    frame().dispatchEvent(new KeyboardEvent('keydown', { key: '-' })); // sous 1 : reste à 1
    fixture.detectChanges();
    expect(Number(cursor.value)).toBe(1);
    const back = save();
    expect(back).toMatchObject({ x: 0, w: 4000, h: 2667 });
    expect(Math.abs(back.y - 167)).toBeLessThanOrEqual(1); // arrondi du recentrage
  });

  it('annonce la zone choisie aux lecteurs d’écran après chaque commande', () => {
    open('3:2');
    const live = fixture.nativeElement.querySelector('[aria-live=polite]') as HTMLElement;
    expect(live.textContent).toContain('Zone choisie');
    frame().dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    fixture.detectChanges();
    expect(live.textContent).toContain(`${save().w} × ${save().h} px`);
  });

  it('se déplace aussi avec les boutons de direction, sans jamais sortir de l’image', () => {
    open('3:2', { x: 0, y: 0, w: 2000, h: 1333 });

    button('←').click(); // déjà à gauche : reste à 0
    expect(save().x).toBe(0);
    button('→').click();
    fixture.detectChanges();
    expect(save().x).toBe(80); // 2 % de 4000
    expect(button('←').getAttribute('aria-label')).toBe('Déplacer vers la gauche');
    expect(button('←').className).toContain('min-h-11'); // zone tactile ≥ 44 px
  });

  it('se déplace au pointeur, converti en pixels de l’original', () => {
    const root = open('3:2', { x: 0, y: 0, w: 2000, h: 1333 });
    const scene = root.querySelector('[data-testid=scene]') as HTMLElement;
    scene.getBoundingClientRect = () => ({ width: 400, height: 300, left: 0, top: 0 }) as DOMRect;

    frame().dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
    frame().dispatchEvent(new PointerEvent('pointermove', { clientX: 150, clientY: 130 }));
    frame().dispatchEvent(new PointerEvent('pointerup'));
    fixture.detectChanges();

    // 50 px d'écran sur 400 = 12,5 % de 4000 = 500 ; 30 px sur 300 = 10 % de 3000 = 300.
    expect(save()).toMatchObject({ x: 500, y: 300 });
    // Après le relâchement, un mouvement ne déplace plus rien.
    frame().dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 300 }));
    expect(save()).toMatchObject({ x: 500, y: 300 });
  });

  it('restitue une zone enregistrée et permet de la modifier', () => {
    const zone = { x: 1200, y: 600, w: 2000, h: 1333 };
    open('3:2', zone);

    expect(save()).toEqual(zone);
  });

  it('« Annuler » et Échap ne valident rien', () => {
    open('3:2');

    button('Annuler').click();
    (fixture.nativeElement.firstElementChild as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    );

    expect(canceled).toBe(2);
    expect(valid).toEqual([]);
  });

  it('« Recadrage automatique » renvoie null', () => {
    open('3:2', { x: 10, y: 10, w: 2000, h: 1333 });

    button('Recadrage automatique').click();

    expect(valid).toEqual([null]);
  });

  it('est accessible : dialogue nommé, zoom libellé, cadre focalisable', async () => {
    const root = open('3:2');

    const dialog = root.querySelector('[role=dialog]') as HTMLElement;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(root.querySelector('#' + dialog.getAttribute('aria-labelledby'))?.textContent).toContain(
      'Recadrer la photo',
    );
    expect(root.querySelector('label[for=crop-zoom]')?.textContent).toContain('Zoom');
    expect(frame().getAttribute('tabindex')).toBe('0');
    expect(frame().getAttribute('aria-label')).toContain('flèches');
    await verifyAccessibility(root);
  });
});
