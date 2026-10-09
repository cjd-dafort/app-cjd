import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ImagePublique } from '../media.models';
import { CjdImage } from './image';

const image: ImagePublique = {
  src: '/media/2026/10/x-r1-960.jpg',
  srcsetWebp: '/media/x-480.webp 480w, /media/x-960.webp 960w',
  srcsetJpeg: '/media/x-480.jpg 480w, /media/x-960.jpg 960w',
  largeur: 960,
  hauteur: 640,
  alt: 'Les jeunes du club',
  altAbsente: false,
};

describe('CjdImage', () => {
  let fixture: ComponentFixture<CjdImage>;

  function creer(valeur: ImagePublique, extra: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(CjdImage);
    fixture.componentRef.setInput('image', valeur);
    for (const [cle, v] of Object.entries(extra)) {
      fixture.componentRef.setInput(cle, v);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('rend un <picture> WebP puis JPEG avec srcset, dimensions et description', () => {
    const racine = creer(image);

    const source = racine.querySelector('picture source') as HTMLSourceElement;
    expect(source.getAttribute('type')).toBe('image/webp');
    expect(source.getAttribute('srcset')).toBe(image.srcsetWebp);
    const img = racine.querySelector('picture img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(image.src);
    expect(img.getAttribute('srcset')).toBe(image.srcsetJpeg);
    expect(img.getAttribute('width')).toBe('960');
    expect(img.getAttribute('height')).toBe('640');
    expect(img.getAttribute('alt')).toBe('Les jeunes du club');
    expect(img.getAttribute('loading')).toBe('lazy');
  });

  it('charge la photo d’accroche en priorité', () => {
    const img = creer(image, { priorite: true }).querySelector('img') as HTMLImageElement;

    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });

  it('n’affiche aucun texte en dur : le repère de description vient du site', () => {
    const sans = creer({ ...image, alt: '', altAbsente: true });
    expect(sans.textContent?.trim()).toBe('');

    const avec = creer(
      { ...image, alt: '', altAbsente: true },
      { libelleDescriptionAbsente: '[DESCRIPTION À CONFIRMER]' },
    );
    expect(avec.textContent).toContain('[DESCRIPTION À CONFIRMER]');
    expect((avec.querySelector('img') as HTMLImageElement).getAttribute('alt')).toBe('');
  });

  it('remplace l’image par un bloc neutre au même ratio quand elle ne se charge pas', () => {
    const racine = creer(image);

    (racine.querySelector('img') as HTMLImageElement).dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(racine.querySelector('picture')).toBeNull();
    const repli = racine.querySelector('[role=img]') as HTMLElement;
    expect(repli.getAttribute('aria-label')).toBe('Les jeunes du club');
    expect(repli.style.aspectRatio.replace(/\s/g, '')).toBe('960/640');
  });

  it('un SVG n’a qu’un src, sans srcset', () => {
    const racine = creer({ ...image, src: '/media/logo-r1.svg', srcsetWebp: '', srcsetJpeg: '' });

    expect(racine.querySelector('source')).toBeNull();
    const img = racine.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('srcset')).toBeNull();
    expect(img.getAttribute('src')).toBe('/media/logo-r1.svg');
  });
});
