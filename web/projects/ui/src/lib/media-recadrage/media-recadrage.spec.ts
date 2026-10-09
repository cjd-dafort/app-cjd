import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Recadrage } from '../media.models';
import { verifierAccessibilite } from '../testing/axe';
import { MediaRecadrage } from './media-recadrage';
import { calculerZone, zoneMaximale, zoomDeZone } from './recadrage-geometrie';

describe('géométrie du recadrage', () => {
  it('la zone maximale suit le ratio de l’emplacement', () => {
    expect(zoneMaximale(4000, 3000, '3:2')).toEqual({ l: 4000, h: 2667 });
    expect(zoneMaximale(2000, 4000, '3:2')).toEqual({ l: 2000, h: 1333 });
    expect(zoneMaximale(4000, 3000, '1:1')).toEqual({ l: 3000, h: 3000 });
  });

  it('garde toujours le ratio à un pixel près et reste dans l’image', () => {
    for (const ratio of ['3:2', '1:1'] as const) {
      for (const zoom of [1, 1.37, 2, 3.9]) {
        for (const [x, y] of [
          [-50, -50],
          [100, 100],
          [9999, 9999],
        ]) {
          const z = calculerZone(4000, 3000, ratio, zoom, x, y);
          const attendue = ratio === '3:2' ? (z.l * 2) / 3 : z.l;
          expect(Math.abs(z.h - attendue)).toBeLessThanOrEqual(1);
          expect(z.x).toBeGreaterThanOrEqual(0);
          expect(z.y).toBeGreaterThanOrEqual(0);
          expect(z.x + z.l).toBeLessThanOrEqual(4000);
          expect(z.y + z.h).toBeLessThanOrEqual(3000);
          expect(z.l).toBeGreaterThanOrEqual(32);
        }
      }
    }
  });

  it('retrouve le zoom d’une zone enregistrée', () => {
    const zone: Recadrage = { x: 100, y: 50, l: 2000, h: 1333 };
    expect(zoomDeZone(4000, 3000, '3:2', zone)).toBeCloseTo(2, 5);
    expect(zoomDeZone(4000, 3000, '3:2', { x: 0, y: 0, l: 4000, h: 2667 })).toBe(1);
  });
});

describe('MediaRecadrage', () => {
  let fixture: ComponentFixture<MediaRecadrage>;
  let valide: (Recadrage | null)[];
  let annule: number;

  function ouvrir(ratio: '3:2' | '1:1', zoneInitiale: Recadrage | null = null) {
    fixture = TestBed.createComponent(MediaRecadrage);
    fixture.componentRef.setInput('source', '/api/admin/medias/abc/apercu');
    fixture.componentRef.setInput('largeur', 4000);
    fixture.componentRef.setInput('hauteur', 3000);
    fixture.componentRef.setInput('ratio', ratio);
    fixture.componentRef.setInput('zoneInitiale', zoneInitiale);
    valide = [];
    annule = 0;
    fixture.componentInstance.valider.subscribe((z) => valide.push(z));
    fixture.componentInstance.annuler.subscribe(() => annule++);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const cadre = () => fixture.nativeElement.querySelector('[data-testid=cadre]') as HTMLElement;
  const bouton = (nom: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === nom,
    ) as HTMLButtonElement;

  function enregistrer(): Recadrage {
    bouton('Enregistrer').click();
    return valide[valide.length - 1] as Recadrage;
  }

  it('propose d’abord la plus grande zone centrée au ratio imposé, en pixels de l’original', () => {
    ouvrir('3:2');

    expect(enregistrer()).toEqual({ x: 0, y: 167, l: 4000, h: 2667 });
    ouvrir('1:1');
    expect(enregistrer()).toEqual({ x: 500, y: 0, l: 3000, h: 3000 });
  });

  it('garde le ratio quand on zoome (3:2 puis 1:1)', () => {
    for (const ratio of ['3:2', '1:1'] as const) {
      ouvrir(ratio);
      const curseur = fixture.nativeElement.querySelector('input[type=range]') as HTMLInputElement;
      curseur.value = '2';
      curseur.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      const zone = enregistrer();
      expect(zone.l).toBeLessThan(3001);
      expect(Math.abs(zone.h - (ratio === '3:2' ? (zone.l * 2) / 3 : zone.l))).toBeLessThanOrEqual(
        1,
      );
      expect(zone.l).toBe(ratio === '3:2' ? 2000 : 1500);
    }
  });

  it('se déplace au clavier : flèches (1 %) et Maj + flèche (10 %)', () => {
    ouvrir('3:2', { x: 1000, y: 500, l: 2000, h: 1333 });

    cadre().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    cadre().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    expect(enregistrer()).toMatchObject({ x: 1040, y: 530 }); // 1 % de 4000 et de 3000

    cadre().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }));
    fixture.detectChanges();
    expect(enregistrer().x).toBe(640); // 1040 − 10 % de 4000
  });

  it('se déplace aussi avec les boutons de direction, sans jamais sortir de l’image', () => {
    ouvrir('3:2', { x: 0, y: 0, l: 2000, h: 1333 });

    bouton('←').click(); // déjà à gauche : reste à 0
    expect(enregistrer().x).toBe(0);
    bouton('→').click();
    fixture.detectChanges();
    expect(enregistrer().x).toBe(80); // 2 % de 4000
    expect(bouton('←').getAttribute('aria-label')).toBe('Déplacer vers la gauche');
    expect(bouton('←').className).toContain('min-h-11'); // zone tactile ≥ 44 px
  });

  it('se déplace au pointeur, converti en pixels de l’original', () => {
    const racine = ouvrir('3:2', { x: 0, y: 0, l: 2000, h: 1333 });
    const scene = racine.querySelector('[data-testid=scene]') as HTMLElement;
    scene.getBoundingClientRect = () => ({ width: 400, height: 300, left: 0, top: 0 }) as DOMRect;

    cadre().dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
    cadre().dispatchEvent(new PointerEvent('pointermove', { clientX: 150, clientY: 130 }));
    cadre().dispatchEvent(new PointerEvent('pointerup'));
    fixture.detectChanges();

    // 50 px d'écran sur 400 = 12,5 % de 4000 = 500 ; 30 px sur 300 = 10 % de 3000 = 300.
    expect(enregistrer()).toMatchObject({ x: 500, y: 300 });
    // Après le relâchement, un mouvement ne déplace plus rien.
    cadre().dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 300 }));
    expect(enregistrer()).toMatchObject({ x: 500, y: 300 });
  });

  it('restitue une zone enregistrée et permet de la modifier', () => {
    const zone = { x: 1200, y: 600, l: 2000, h: 1333 };
    ouvrir('3:2', zone);

    expect(enregistrer()).toEqual(zone);
  });

  it('« Annuler » et Échap ne valident rien', () => {
    ouvrir('3:2');

    bouton('Annuler').click();
    (fixture.nativeElement.firstElementChild as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape' }),
    );

    expect(annule).toBe(2);
    expect(valide).toEqual([]);
  });

  it('« Recadrage automatique » renvoie null', () => {
    ouvrir('3:2', { x: 10, y: 10, l: 2000, h: 1333 });

    bouton('Recadrage automatique').click();

    expect(valide).toEqual([null]);
  });

  it('est accessible : dialogue nommé, zoom libellé, cadre focalisable', async () => {
    const racine = ouvrir('3:2');

    const dialogue = racine.querySelector('[role=dialog]') as HTMLElement;
    expect(dialogue.getAttribute('aria-modal')).toBe('true');
    expect(
      racine.querySelector('#' + dialogue.getAttribute('aria-labelledby'))?.textContent,
    ).toContain('Recadrer la photo');
    expect(racine.querySelector('label[for=recadrage-zoom]')?.textContent).toContain('Zoom');
    expect(cadre().getAttribute('tabindex')).toBe('0');
    expect(cadre().getAttribute('aria-label')).toContain('flèches');
    await verifierAccessibilite(racine);
  });
});
