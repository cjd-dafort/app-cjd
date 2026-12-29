import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { verifyAccessibility } from '../testing/axe';
import { MediaPicker } from './media-picker';

const photo = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '12:7',
  width: 4000,
  height: 3000,
  crop: null,
  preview: '/media/abc-480.jpg',
  previewComplete: '/api/admin/media/abc/preview',
  altFr: null,
  altAr: null,
  variants: [{ width: 960, height: 640, format: 'webp', url: '/media/x.webp', weight: 70000 }],
  version: 1,
} as unknown as Media;

/** WCAG 2.2 AA : le sélecteur est utilisable dans tous ses états, au clavier et avec un lecteur d'écran. */
describe('MediaPicker — accessibilité', () => {
  let fixture: ComponentFixture<MediaPicker>;
  let http: HttpTestingController;

  async function open(slot: 'ACTION' | 'PORTRAIT', media: Media | null = null) {
    TestBed.configureTestingModule({
      imports: [MediaPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(MediaPicker);
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('slot', slot);
    fixture.componentRef.setInput('media', media);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const root = () => fixture.nativeElement as HTMLElement;
  const button = (name: string) =>
    Array.from(root().querySelectorAll('button')).find((b) => b.textContent?.trim() === name);

  function choose(file: File) {
    const field = root().querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(field, 'files', {
      configurable: true,
      value: { length: 1, 0: file, item: (i: number) => (i === 0 ? file : null) },
    });
    field.dispatchEvent(new Event('change'));
  }

  afterEach(() => http.verify());

  it('état vide', async () => {
    await open('ACTION');

    await verifyAccessibility(root());
    // Le champ fichier est nommé par le libellé du bloc ; le bouton visible a un nom accessible.
    expect(root().querySelector('input[type=file]')?.getAttribute('aria-labelledby')).toBeTruthy();
    expect(button('Choisir une photo')).toBeDefined();
  });

  it('envoi en cours : barre de progression nommée et annoncée', async () => {
    await open('ACTION');
    choose(new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' }));
    await fixture.whenStable();
    const httpRequest = http.expectOne('/api/admin/media');
    httpRequest.event({ type: 1, loaded: 40, total: 100 });
    fixture.detectChanges();

    const bar = root().querySelector('[role=progressbar]') as HTMLElement;
    expect(bar.getAttribute('aria-label')).toBe('Envoi de la photo');
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    await verifyAccessibility(root());
    httpRequest.flush(photo);
  });

  it('photo envoyée avec ses descriptions, ratio portrait', async () => {
    await open('PORTRAIT', { ...photo, ratio: '1:1', altFr: 'Cissé Yamodou, président' });

    await verifyAccessibility(root());
    for (const field of Array.from(root().querySelectorAll('textarea'))) {
      expect(root().querySelector(`label[for="${field.id}"]`)).toBeTruthy(); // un libellé par champ
    }
  });

  it('description manquante : l’alerte est un texte, pas une couleur seule', async () => {
    await open('ACTION', photo);

    expect(root().textContent).toContain('Description manquante');
    await verifyAccessibility(root());
  });

  it('erreur d’envoi : annoncée par role=alert, « Réessayer » au clavier', async () => {
    await open('ACTION');
    choose(new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' }));
    await fixture.whenStable();
    http.expectOne('/api/admin/media').error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();

    expect(root().querySelector('[role=alert]')).toBeTruthy();
    const retry = button('Réessayer') as HTMLButtonElement;
    expect(retry.tagName).toBe('BUTTON'); // focalisable et activable au clavier
    await verifyAccessibility(root());
  });

  it('confirmation de suppression : groupe nommé', async () => {
    await open('ACTION', photo);
    button('Supprimer la photo')!.click();
    fixture.detectChanges();

    expect(
      root().querySelector('[role=group][aria-label="Confirmer la suppression"]'),
    ).toBeTruthy();
    await verifyAccessibility(root());
  });
});
