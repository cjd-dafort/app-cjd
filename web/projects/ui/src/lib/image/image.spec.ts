import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PublicImage } from '../media.models';
import { UiImage } from './image';

const image: PublicImage = {
  src: '/media/2026/10/x-r1-960.jpg',
  srcsetWebp: '/media/x-480.webp 480w, /media/x-960.webp 960w',
  srcsetJpeg: '/media/x-480.jpg 480w, /media/x-960.jpg 960w',
  width: 960,
  height: 640,
  alt: 'Les jeunes du club',
  missingAlt: false,
};

describe('UiImage', () => {
  let fixture: ComponentFixture<UiImage>;

  function create(value: PublicImage, extra: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(UiImage);
    fixture.componentRef.setInput('image', value);
    for (const [key, v] of Object.entries(extra)) {
      fixture.componentRef.setInput(key, v);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('rend un <picture> WebP puis JPEG avec srcset, dimensions et description', () => {
    const root = create(image);

    const source = root.querySelector('picture source') as HTMLSourceElement;
    expect(source.getAttribute('type')).toBe('image/webp');
    expect(source.getAttribute('srcset')).toBe(image.srcsetWebp);
    const img = root.querySelector('picture img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(image.src);
    expect(img.getAttribute('srcset')).toBe(image.srcsetJpeg);
    expect(img.getAttribute('width')).toBe('960');
    expect(img.getAttribute('height')).toBe('640');
    expect(img.getAttribute('alt')).toBe('Les jeunes du club');
    expect(img.getAttribute('loading')).toBe('lazy');
  });

  it('charge la photo d’accroche en priorité', () => {
    const img = create(image, { priority: true }).querySelector('img') as HTMLImageElement;

    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });

  it('n’affiche aucun texte en dur : le repère de description vient du site', () => {
    const without = create({ ...image, alt: '', missingAlt: true });
    expect(without.textContent?.trim()).toBe('');

    const using = create(
      { ...image, alt: '', missingAlt: true },
      { labelDescriptionMissing: '[DESCRIPTION À CONFIRMER]' },
    );
    expect(using.textContent).toContain('[DESCRIPTION À CONFIRMER]');
    expect((using.querySelector('img') as HTMLImageElement).getAttribute('alt')).toBe('');
  });

  it('remplace l’image par un bloc neutre au même ratio quand elle ne se charge pas', () => {
    const root = create(image);

    (root.querySelector('img') as HTMLImageElement).dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(root.querySelector('picture')).toBeNull();
    const fallback = root.querySelector('[role=img]') as HTMLElement;
    expect(fallback.getAttribute('aria-label')).toBe('Les jeunes du club');
    expect(fallback.style.aspectRatio.replace(/\s/g, '')).toBe('960/640');
  });

  it('un SVG n’a qu’un src, sans srcset', () => {
    const root = create({ ...image, src: '/media/logo-r1.svg', srcsetWebp: '', srcsetJpeg: '' });

    expect(root.querySelector('source')).toBeNull();
    const img = root.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('srcset')).toBeNull();
    expect(img.getAttribute('src')).toBe('/media/logo-r1.svg');
  });
});
