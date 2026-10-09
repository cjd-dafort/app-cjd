import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Media } from '../media.models';
import { MESSAGE_HEIC_ILLISIBLE, convertirHeic, estHeic } from './conversion-heic';
import { MediaPicker } from './media-picker';

const media = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '3:2',
  apercu: '/media/2026/10/abc-r1-960.jpg',
  altFr: null,
  variantes: [
    { largeur: 960, hauteur: 640, format: 'webp', url: '/media/x-960.webp', poids: 71680 },
    { largeur: 480, hauteur: 320, format: 'webp', url: '/media/x-480.webp', poids: 20000 },
  ],
} as unknown as Media;

/** Formulaire parent : le picker ne doit jamais toucher à ce qu'il contient (US1-3). */
@Component({
  imports: [MediaPicker],
  template: `<cjd-media-picker emplacement="ACTION" [(media)]="choisi" />`,
})
class Parent {
  readonly titre = new FormControl('Journée d’orientation');
  readonly choisi = signal<Media | null>(null);
}

async function attendre(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  fixture.detectChanges();
}

function choisir(fixture: ComponentFixture<Parent>, fichier: File) {
  const champ = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
  // jsdom n'a pas de DataTransfer : on fournit directement la liste de fichiers du champ.
  Object.defineProperty(champ, 'files', {
    configurable: true,
    value: { length: 1, 0: fichier, item: (i: number) => (i === 0 ? fichier : null) },
  });
  champ.dispatchEvent(new Event('change'));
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
    await attendre(fixture);
  });

  afterEach(() => http.verify());

  const photo = (taille = 1000, nom = 'photo.jpg', type = 'image/jpeg') =>
    new File([new Uint8Array(taille)], nom, { type });

  it('envoie la photo avec une barre de progression puis affiche l’aperçu', async () => {
    choisir(fixture, photo());
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/medias');
    expect((requete.request.body as FormData).get('emplacement')).toBe('ACTION');

    requete.event({ type: 1, loaded: 30, total: 100 });
    fixture.detectChanges();
    const barre = fixture.nativeElement.querySelector('[role=progressbar]') as HTMLElement;
    expect(barre.getAttribute('aria-valuenow')).toBe('30');
    expect(fixture.nativeElement.textContent).toContain('Envoi en cours… 30 %');

    requete.flush(media);
    await attendre(fixture);

    expect(fixture.componentInstance.choisi()).toEqual(media);
    expect(fixture.nativeElement.querySelector('[role=progressbar]')).toBeNull();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('/media/2026/10/abc-r1-960.jpg');
    expect(fixture.nativeElement.textContent).toContain('Compressée automatiquement (≈ 70 Ko)');
    expect(fixture.nativeElement.textContent).toContain('Commune aux deux langues');
  });

  it('refuse un fichier de plus de 15 Mo sans appel réseau', async () => {
    choisir(fixture, photo(15 * 1024 * 1024 + 1));
    await attendre(fixture);

    http.expectNone('/api/admin/medias');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'Le fichier dépasse 15 Mo',
    );
  });

  it('refuse un fichier qui n’est pas une image sans appel réseau', async () => {
    choisir(fixture, photo(10, 'note.txt', 'text/plain'));
    await attendre(fixture);

    http.expectNone('/api/admin/medias');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'n’est pas une image acceptée',
    );
  });

  it('affiche « Réessayer » après une coupure et rejoue le même fichier sans toucher au formulaire parent (US1-3)', async () => {
    const parent = fixture.componentInstance;
    parent.titre.setValue('Titre en cours de saisie');
    choisir(fixture, photo(2000, 'IMG_0001.jpg'));
    await attendre(fixture);

    http.expectOne('/api/admin/medias').error(new ProgressEvent('error'), { status: 0 });
    await attendre(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('connexion');
    const bouton = Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === 'Réessayer',
    ) as HTMLButtonElement;
    expect(bouton).toBeTruthy();
    expect(bouton.className).toContain('min-h-11'); // zone tactile ≥ 44 px
    expect(parent.titre.value).toBe('Titre en cours de saisie'); // contenu en cours conservé

    bouton.click();
    await attendre(fixture);
    const nouvelle = http.expectOne('/api/admin/medias');
    expect(((nouvelle.request.body as FormData).get('fichier') as File).name).toBe('IMG_0001.jpg');
    nouvelle.flush(media);
    await attendre(fixture);

    expect(parent.choisi()).toEqual(media);
    expect(parent.titre.value).toBe('Titre en cours de saisie');
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
  });

  it('montre le message de l’API sans « Réessayer » quand le fichier est refusé', async () => {
    choisir(fixture, photo());
    await attendre(fixture);

    http
      .expectOne('/api/admin/medias')
      .flush(
        { detail: 'Ce fichier n’est pas une image acceptée (JPEG, PNG, WebP).' },
        { status: 415, statusText: 'Unsupported Media Type' },
      );
    await attendre(fixture);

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
    await attendre(fixture);

    choisir(fixture, new File([new Uint8Array(10)], 'IMG_0007.JPG', { type: '' }));
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/medias');
    expect(((requete.request.body as FormData).get('fichier') as File).name).toBe('IMG_0007.JPG');
    http.verify();
  });

  it('refuse toujours un fichier sans type ni extension d’image', async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Parent);
    const http = TestBed.inject(HttpTestingController);
    await attendre(fixture);

    choisir(fixture, new File([new Uint8Array(10)], 'document.pdf', { type: '' }));
    await attendre(fixture);

    http.expectNone('/api/admin/medias');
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
    await attendre(fixture);

    // Emplacement « photo d'action » : pas de SVG dans le sélecteur, et un SVG déposé est refusé sans appel réseau.
    const champ = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    expect(champ.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp');
    choisir(fixture, new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));
    await attendre(fixture);
    http.expectNone('/api/admin/medias');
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
    fixture.componentRef.setInput('emplacement', 'LOGO_PARTENAIRE');
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await fixture.whenStable();

    const champ = fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    expect(champ.getAttribute('accept')).toBe('image/jpeg,image/png,image/webp,image/svg+xml');
    expect(fixture.nativeElement.textContent).toContain('JPEG, PNG, WebP ou SVG, 15 Mo au plus.');
    const fichier = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });
    Object.defineProperty(champ, 'files', {
      configurable: true,
      value: { length: 1, 0: fichier, item: (i: number) => (i === 0 ? fichier : null) },
    });
    champ.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    const requete = http.expectOne('/api/admin/medias');
    expect((requete.request.body as FormData).get('emplacement')).toBe('LOGO_PARTENAIRE');
    expect(((requete.request.body as FormData).get('fichier') as File).name).toBe('logo.svg');
    http.verify();
  });
});

describe('conversion HEIC', () => {
  const heic = new File([new Uint8Array(10)], 'IMG_0042.HEIC', { type: '' });
  const bitmap = { width: 10, height: 10, close: () => undefined } as unknown as ImageBitmap;

  it('reconnaît une photo HEIC à son type ou à son extension', () => {
    expect(estHeic(heic)).toBe(true);
    expect(estHeic(new File([], 'a.jpg', { type: 'image/heic' }))).toBe(true);
    expect(estHeic(new File([], 'a.jpg', { type: 'image/jpeg' }))).toBe(false);
  });

  it('exporte la photo en JPEG et renomme le fichier', async () => {
    const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });
    const resultat = await convertirHeic(heic, {
      decoder: async () => bitmap,
      versJpeg: async (_image, qualite) => {
        expect(qualite).toBe(0.92);
        return jpeg;
      },
    });

    expect(resultat.blob).toBe(jpeg);
    expect(resultat.nom).toBe('IMG_0042.jpg');
  });

  it('explique quoi faire quand le navigateur ne sait pas lire le HEIC', async () => {
    await expect(
      convertirHeic(heic, {
        decoder: async () => {
          throw new Error('format non pris en charge');
        },
        versJpeg: async () => null,
      }),
    ).rejects.toThrow(MESSAGE_HEIC_ILLISIBLE);
  });
});
