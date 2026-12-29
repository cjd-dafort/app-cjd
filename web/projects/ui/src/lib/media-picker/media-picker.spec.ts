import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Media } from '../media.models';
import { MESSAGE_HEIC_UNREADABLE, convertHeic, isHeic } from './conversion-heic';
import { verifyAccessibility } from '../testing/axe';
import { MediaPicker } from './media-picker';

const media = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '12:7',
  preview: '/media/2026/10/abc-r1-960.jpg',
  altFr: null,
  variants: [
    { width: 960, height: 640, format: 'webp', url: '/media/x-960.webp', weight: 71680 },
    { width: 480, height: 320, format: 'webp', url: '/media/x-480.webp', weight: 20000 },
  ],
} as unknown as Media;

/** Formulaire parent : le picker ne doit jamais toucher à ce qu'il contient (US1-3). */
@Component({
  imports: [MediaPicker],
  template: `<ui-media-picker slot="ACTION" [(media)]="chosen" />`,
})
class Parent {
  readonly title = new FormControl('Journée d’orientation');
  readonly chosen = signal<Media | null>(null);
}

async function wait(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  fixture.detectChanges();
}

function choose(fixture: ComponentFixture<Parent>, file: File) {
  const field = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
  // jsdom n'a pas de DataTransfer : on fournit directement la liste de fichiers du champ.
  Object.defineProperty(field, 'files', {
    configurable: true,
    value: { length: 1, 0: file, item: (i: number) => (i === 0 ? file : null) },
  });
  field.dispatchEvent(new Event('change'));
}

describe('MediaPicker', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const photo = (size = 1000, name = 'photo.jpg', type = 'image/jpeg') =>
    new File([new Uint8Array(size)], name, { type });

  it('envoie la photo avec une barre de progression puis affiche l’aperçu', async () => {
    choose(fixture, photo());
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media');
    expect((httpRequest.request.body as FormData).get('slot')).toBe('ACTION');

    httpRequest.event({ type: 1, loaded: 30, total: 100 });
    fixture.detectChanges();
    const bar = fixture.nativeElement.querySelector('[role=progressbar]') as HTMLElement;
    expect(bar.getAttribute('aria-valuenow')).toBe('30');
    expect(fixture.nativeElement.textContent).toContain('Envoi en cours… 30 %');

    httpRequest.flush(media);
    await wait(fixture);

    expect(fixture.componentInstance.chosen()).toEqual(media);
    expect(fixture.nativeElement.querySelector('[role=progressbar]')).toBeNull();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/media/2026/10/abc-r1-960.jpg');
    expect(fixture.nativeElement.textContent).toContain('Compressée automatiquement (≈ 70 Ko)');
    expect(fixture.nativeElement.textContent).toContain('Commune aux deux langues');
  });

  it('refuse un fichier de plus de 15 Mo sans appel réseau', async () => {
    choose(fixture, photo(15 * 1024 * 1024 + 1));
    await wait(fixture);

    http.expectNone('/api/admin/media');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'Le fichier dépasse 15 Mo',
    );
  });

  it('refuse un fichier qui n’est pas une image sans appel réseau', async () => {
    choose(fixture, photo(10, 'note.txt', 'text/plain'));
    await wait(fixture);

    http.expectNone('/api/admin/media');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'n’est pas une image acceptée',
    );
  });

  it('affiche « Réessayer » après une coupure et rejoue le même fichier sans toucher au formulaire parent (US1-3)', async () => {
    const parent = fixture.componentInstance;
    parent.title.setValue('Titre en cours de saisie');
    choose(fixture, photo(2000, 'IMG_0001.jpg'));
    await wait(fixture);

    http.expectOne('/api/admin/media').error(new ProgressEvent('error'), { status: 0 });
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('connexion');
    const button = Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === 'Réessayer',
    ) as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.className).toContain('min-h-11'); // zone tactile ≥ 44 px
    expect(parent.title.value).toBe('Titre en cours de saisie'); // contenu en cours conservé

    button.click();
    await wait(fixture);
    const fresh = http.expectOne('/api/admin/media');
    expect(((fresh.request.body as FormData).get('file') as File).name).toBe('IMG_0001.jpg');
    fresh.flush(media);
    await wait(fixture);

    expect(parent.chosen()).toEqual(media);
    expect(parent.title.value).toBe('Titre en cours de saisie');
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
  });

  it('montre le message de l’API sans « Réessayer » quand le fichier est refusé', async () => {
    choose(fixture, photo());
    await wait(fixture);

    http
      .expectOne('/api/admin/media')
      .flush(
        { detail: 'Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).' },
        { status: 415, statusText: 'Unsupported Media Type' },
      );
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'n’est pas une image acceptée',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Réessayer');
  });
});

describe('MediaPicker — fichier sans type MIME', () => {
  it('envoie une photo dont le navigateur ne donne pas le type, d’après son extension', async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Parent);
    const http = TestBed.inject(HttpTestingController);
    await wait(fixture);

    choose(fixture, new File([new Uint8Array(10)], 'IMG_0007.JPG', { type: '' }));
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media');
    expect(((httpRequest.request.body as FormData).get('file') as File).name).toBe('IMG_0007.JPG');
    http.verify();
  });

  it('refuse toujours un fichier sans type ni extension d’image', async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Parent);
    const http = TestBed.inject(HttpTestingController);
    await wait(fixture);

    choose(fixture, new File([new Uint8Array(10)], 'document.pdf', { type: '' }));
    await wait(fixture);

    http.expectNone('/api/admin/media');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'n’est pas une image acceptée',
    );
    http.verify();
  });
});

describe('MediaPicker — SVG', () => {
  it('n’accepte le SVG que pour les logos', async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Parent);
    const http = TestBed.inject(HttpTestingController);
    await wait(fixture);

    // Emplacement « photo d'action » : pas de SVG dans le sélecteur, et un SVG déposé est refusé sans appel réseau.
    const field = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    expect(field.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
    choose(fixture, new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));
    await wait(fixture);
    http.expectNone('/api/admin/media');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'Le format SVG est réservé aux logos.',
    );
    http.verify();
  });

  it('propose le SVG sur un emplacement de logo et envoie le fichier', async () => {
    TestBed.configureTestingModule({
      imports: [MediaPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MediaPicker);
    fixture.componentRef.setInput('slot', 'PARTNER_LOGO');
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await fixture.whenStable();

    const field = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    expect(field.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp,image/svg+xml');
    expect(fixture.nativeElement.textContent).toContain('JPEG, PNG, WebP ou SVG, 15 Mo au plus.');
    const file = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });
    Object.defineProperty(field, 'files', {
      configurable: true,
      value: { length: 1, 0: file, item: (i: number) => (i === 0 ? file : null) },
    });
    field.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    const httpRequest = http.expectOne('/api/admin/media');
    expect((httpRequest.request.body as FormData).get('slot')).toBe('PARTNER_LOGO');
    expect(((httpRequest.request.body as FormData).get('file') as File).name).toBe('logo.svg');
    http.verify();
  });
});

describe('MediaPicker, variante portrait (SPEC 007.1)', () => {
  it('montre un aperçu rond et retire le portrait sans supprimer le média', async () => {
    TestBed.configureTestingModule({
      imports: [MediaPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MediaPicker);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('slot', 'PORTRAIT');
    fixture.componentRef.setInput('variant', 'portrait');
    fixture.componentRef.setInput('idBase', 'portrait');
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    await fixture.whenStable();
    const choose = root.querySelector<HTMLElement>('#portrait-choose')!;
    expect(choose.textContent).toContain('Choisir une photo');
    expect(root.textContent).toContain('JPEG, PNG ou WebP, 15 Mo au plus.');
    expect(root.querySelector('#portrait-remove')).toBeNull();

    fixture.componentInstance.media.set({
      id: 'm1',
      typeMime: 'image/jpeg',
      ratio: '1:1',
      preview: '/media/m1.webp',
      altFr: null,
      altAr: null,
      variants: [],
      version: 0,
    } as unknown as Media);
    await fixture.whenStable();
    expect(root.querySelector('img')!.getAttribute('alt')).toBe('Portrait actuel');
    expect(choose.textContent).toContain('Changer');
    expect(root.textContent).toContain('Recadrer');
    expect(root.querySelector('textarea')).toBeNull();

    await verifyAccessibility(root);

    root.querySelector<HTMLElement>('#portrait-remove')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.media()).toBeNull();
    expect(document.activeElement).toBe(choose);
    http.verify();
    root.remove();
  });
});

describe('conversion HEIC', () => {
  const heic = new File([new Uint8Array(10)], 'IMG_0042.HEIC', { type: '' });
  const bitmap = { width: 10, height: 10, close: () => undefined } as unknown as ImageBitmap;

  it('reconnaît une photo HEIC à son type ou à son extension', () => {
    expect(isHeic(heic)).toBe(true);
    expect(isHeic(new File([], 'a.jpg', { type: 'image/heic' }))).toBe(true);
    expect(isHeic(new File([], 'a.jpg', { type: 'image/jpeg' }))).toBe(false);
  });

  it('exporte la photo en JPEG et renomme le fichier', async () => {
    const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });
    const result = await convertHeic(heic, {
      decoder: async () => bitmap,
      toJpeg: async (_image, quality) => {
        expect(quality).toBe(0.92);
        return jpeg;
      },
    });

    expect(result.blob).toBe(jpeg);
    expect(result.name).toBe('IMG_0042.jpg');
  });

  it('explique quoi faire quand le navigateur ne sait pas lire le HEIC', async () => {
    await expect(
      convertHeic(heic, {
        decoder: async () => {
          throw new Error('format non pris en charge');
        },
        toJpeg: async () => null,
      }),
    ).rejects.toThrow(MESSAGE_HEIC_UNREADABLE);
  });
});
