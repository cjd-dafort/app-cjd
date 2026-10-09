import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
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
  altFr: 'Les jeunes du club',
  altAr: null,
  variantes: [],
  version: 7,
} as unknown as Media;

@Component({
  imports: [MediaPicker],
  template: `<cjd-media-picker emplacement="ACTION" [(media)]="choisi" />`,
})
class Parent {
  readonly choisi = signal<Media | null>(null);
}

async function attendre(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('MediaPicker — recadrage', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  const bouton = (nom: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === nom,
    ) as HTMLButtonElement | undefined;

  async function ouvrir(media: Media) {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.choisi.set(media);
    await attendre(fixture);
  }

  afterEach(() => http.verify());

  it('ouvre la fenêtre sur la photo entière et enregistre la zone avec la version du média', async () => {
    await ouvrir(photo);

    bouton('Recadrer')!.click();
    await attendre(fixture);
    const dialogue = fixture.nativeElement.querySelector('[role=dialog]');
    expect(dialogue).toBeTruthy();
    expect((dialogue.querySelector('img') as HTMLImageElement).getAttribute('src')).toBe(
      '/api/admin/medias/abc/apercu',
    );

    bouton('Enregistrer')!.click();
    await attendre(fixture);
    const requete = http.expectOne('/api/admin/medias/abc');
    expect(requete.request.method).toBe('PATCH');
    expect(requete.request.body).toEqual({
      version: 7,
      recadrage: { x: 0, y: 167, l: 4000, h: 2667 },
    });
    requete.flush({ ...photo, version: 8, recadrage: { x: 0, y: 167, l: 4000, h: 2667 } });
    await attendre(fixture);

    expect(fixture.componentInstance.choisi()?.version).toBe(8);
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
  });

  it('« Annuler » ferme la fenêtre sans rien envoyer', async () => {
    await ouvrir(photo);
    bouton('Recadrer')!.click();
    await attendre(fixture);

    bouton('Annuler')!.click();
    await attendre(fixture);

    http.expectNone('/api/admin/medias/abc');
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
    expect(fixture.componentInstance.choisi()).toEqual(photo);
  });

  it('« Recadrage automatique » envoie recadrage: null', async () => {
    await ouvrir({ ...photo, recadrage: { x: 10, y: 10, l: 2000, h: 1333 } });
    bouton('Recadrer')!.click();
    await attendre(fixture);

    bouton('Recadrage automatique')!.click();
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/medias/abc');
    expect(requete.request.body).toEqual({ version: 7, recadrage: null });
    requete.flush({ ...photo, version: 8 });
  });

  it('affiche le refus de l’API et ferme la fenêtre, la photo reste inchangée', async () => {
    await ouvrir(photo);
    bouton('Recadrer')!.click();
    await attendre(fixture);
    bouton('Enregistrer')!.click();
    await attendre(fixture);

    http
      .expectOne('/api/admin/medias/abc')
      .flush(
        { detail: 'La zone choisie doit respecter le format 3:2.' },
        { status: 422, statusText: 'x' },
      );
    await attendre(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('format 3:2');
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
    expect(fixture.componentInstance.choisi()).toEqual(photo);
  });

  it('un logo SVG n’a pas de bouton « Recadrer »', async () => {
    await ouvrir({ ...photo, typeMime: 'image/svg+xml', apercuComplet: null });

    expect(bouton('Recadrer')).toBeUndefined();
    expect(bouton('Changer')).toBeDefined();
  });
});
