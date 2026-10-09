import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { verifierAccessibilite } from '../testing/axe';
import { MediaPicker } from './media-picker';

const photo = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '3:2',
  largeur: 4000,
  hauteur: 3000,
  recadrage: null,
  apercu: '/media/abc-480.jpg',
  apercuComplet: '/api/admin/medias/abc/apercu',
  altFr: null,
  altAr: null,
  variantes: [{ largeur: 960, hauteur: 640, format: 'webp', url: '/media/x.webp', poids: 70000 }],
  version: 1,
} as unknown as Media;

/** WCAG 2.2 AA : le sélecteur est utilisable dans tous ses états, au clavier et avec un lecteur d'écran. */
describe('MediaPicker — accessibilité', () => {
  let fixture: ComponentFixture<MediaPicker>;
  let http: HttpTestingController;

  async function ouvrir(emplacement: 'ACTION' | 'PORTRAIT', media: Media | null = null) {
    TestBed.configureTestingModule({
      imports: [MediaPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(MediaPicker);
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('emplacement', emplacement);
    fixture.componentRef.setInput('media', media);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const racine = () => fixture.nativeElement as HTMLElement;
  const bouton = (nom: string) =>
    Array.from(racine().querySelectorAll('button')).find((b) => b.textContent?.trim() === nom);

  function choisir(fichier: File) {
    const champ = racine().querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(champ, 'files', {
      configurable: true,
      value: { length: 1, 0: fichier, item: (i: number) => (i === 0 ? fichier : null) },
    });
    champ.dispatchEvent(new Event('change'));
  }

  afterEach(() => http.verify());

  it('état vide', async () => {
    await ouvrir('ACTION');

    await verifierAccessibilite(racine());
    // Le champ fichier est nommé par le libellé du bloc ; le bouton visible a un nom accessible.
    expect(
      racine().querySelector('input[type=file]')?.getAttribute('aria-labelledby'),
    ).toBeTruthy();
    expect(bouton('Choisir une photo')).toBeDefined();
  });

  it('envoi en cours : barre de progression nommée et annoncée', async () => {
    await ouvrir('ACTION');
    choisir(new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' }));
    await fixture.whenStable();
    const requete = http.expectOne('/api/admin/medias');
    requete.event({ type: 1, loaded: 40, total: 100 });
    fixture.detectChanges();

    const barre = racine().querySelector('[role=progressbar]') as HTMLElement;
    expect(barre.getAttribute('aria-label')).toBe('Envoi de la photo');
    expect(barre.getAttribute('aria-valuenow')).toBe('40');
    await verifierAccessibilite(racine());
    requete.flush(photo);
  });

  it('photo envoyée avec ses descriptions, ratio portrait', async () => {
    await ouvrir('PORTRAIT', { ...photo, ratio: '1:1', altFr: 'Cissé Yamodou, président' });

    await verifierAccessibilite(racine());
    for (const champ of Array.from(racine().querySelectorAll('textarea'))) {
      expect(racine().querySelector(`label[for="${champ.id}"]`)).toBeTruthy(); // un libellé par champ
    }
  });

  it('description manquante : l’alerte est un texte, pas une couleur seule', async () => {
    await ouvrir('ACTION', photo);

    expect(racine().textContent).toContain('Description manquante');
    await verifierAccessibilite(racine());
  });

  it('erreur d’envoi : annoncée par role=alert, « Réessayer » au clavier', async () => {
    await ouvrir('ACTION');
    choisir(new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' }));
    await fixture.whenStable();
    http.expectOne('/api/admin/medias').error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();

    expect(racine().querySelector('[role=alert]')).toBeTruthy();
    const reessayer = bouton('Réessayer') as HTMLButtonElement;
    expect(reessayer.tagName).toBe('BUTTON'); // focalisable et activable au clavier
    await verifierAccessibilite(racine());
  });

  it('confirmation de suppression : groupe nommé', async () => {
    await ouvrir('ACTION', photo);
    bouton('Supprimer la photo')!.click();
    fixture.detectChanges();

    expect(
      racine().querySelector('[role=group][aria-label="Confirmer la suppression"]'),
    ).toBeTruthy();
    await verifierAccessibilite(racine());
  });
});
