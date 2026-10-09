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
  width: 4000,
  height: 3000,
  crop: null,
  preview: '/media/abc-480.jpg',
  previewComplete: '/api/admin/media/abc/preview',
  altFr: 'Les jeunes du club',
  altAr: null,
  variants: [],
  version: 7,
} as unknown as Media;

@Component({
  imports: [MediaPicker],
  template: `<ui-media-picker slot="ACTION" [(media)]="chosen" />`,
})
class Parent {
  readonly chosen = signal<Media | null>(null);
}

async function wait(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('MediaPicker — recadrage', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  const button = (name: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === name,
    ) as HTMLButtonElement | undefined;

  async function open(media: Media) {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.chosen.set(media);
    await wait(fixture);
  }

  afterEach(() => http.verify());

  it('ouvre la fenêtre sur la photo entière et enregistre la zone avec la version du média', async () => {
    await open(photo);

    button('Recadrer')!.click();
    await wait(fixture);
    const dialog = fixture.nativeElement.querySelector('[role=dialog]');
    expect(dialog).toBeTruthy();
    expect((dialog.querySelector('img') as HTMLImageElement).getAttribute('src')).toBe(
      '/api/admin/media/abc/preview',
    );

    button('Enregistrer')!.click();
    await wait(fixture);
    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.method).toBe('PATCH');
    expect(httpRequest.request.body).toEqual({
      version: 7,
      crop: { x: 0, y: 167, w: 4000, h: 2667 },
    });
    httpRequest.flush({ ...photo, version: 8, crop: { x: 0, y: 167, w: 4000, h: 2667 } });
    await wait(fixture);

    expect(fixture.componentInstance.chosen()?.version).toBe(8);
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
  });

  it('« Annuler » ferme la fenêtre sans rien envoyer', async () => {
    await open(photo);
    button('Recadrer')!.click();
    await wait(fixture);

    button('Annuler')!.click();
    await wait(fixture);

    http.expectNone('/api/admin/media/abc');
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
    expect(fixture.componentInstance.chosen()).toEqual(photo);
  });

  it('« Recadrage automatique » envoie recadrage: null', async () => {
    await open({ ...photo, crop: { x: 10, y: 10, w: 2000, h: 1333 } });
    button('Recadrer')!.click();
    await wait(fixture);

    button('Recadrage automatique')!.click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.body).toEqual({ version: 7, crop: null });
    httpRequest.flush({ ...photo, version: 8 });
  });

  it('affiche le refus de l’API et ferme la fenêtre, la photo reste inchangée', async () => {
    await open(photo);
    button('Recadrer')!.click();
    await wait(fixture);
    button('Enregistrer')!.click();
    await wait(fixture);

    http
      .expectOne('/api/admin/media/abc')
      .flush(
        { detail: 'La zone choisie doit respecter le format 3:2.' },
        { status: 422, statusText: 'x' },
      );
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('format 3:2');
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
    expect(fixture.componentInstance.chosen()).toEqual(photo);
  });

  it('un logo SVG n’a pas de bouton « Recadrer »', async () => {
    await open({ ...photo, typeMime: 'image/svg+xml', previewComplete: null });

    expect(button('Recadrer')).toBeUndefined();
    expect(button('Changer')).toBeDefined();
  });
});
