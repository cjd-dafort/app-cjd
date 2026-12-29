import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { MediaPicker } from './media-picker';

const photo = {
  id: 'abc',
  typeMime: 'image/jpeg',
  slot: 'ACTION',
  ratio: '12:7',
  featuredRatio: '16:9',
  width: 4000,
  height: 3000,
  crop: null,
  featuredCrop: null,
  preview: '/media/abc-480.jpg',
  previewComplete: '/api/admin/media/abc/preview',
  altFr: 'Les jeunes du club',
  altAr: null,
  variants: [],
  version: 7,
} as unknown as Media;

@Component({
  imports: [MediaPicker],
  template: `<ui-media-picker slot="ACTION" [featured]="featured()" [(media)]="chosen" />`,
})
class Parent {
  readonly chosen = signal<Media | null>(null);
  readonly featured = signal(false);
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
      (b) =>
        (b as HTMLElement).textContent?.trim() === name ||
        (b as HTMLElement).getAttribute('aria-label') === name,
    ) as HTMLButtonElement | undefined;

  async function open(media: Media, featured = false) {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.chosen.set(media);
    fixture.componentInstance.featured.set(featured);
    await wait(fixture);
  }

  afterEach(() => http.verify());

  it('ouvre la fenêtre sur la photo entière et enregistre la zone avec la version du média', async () => {
    await open({ ...photo, crop: { x: 0, y: 333, w: 4000, h: 2333 } });

    button('Recadrer')!.click();
    await wait(fixture);
    const dialog = fixture.nativeElement.querySelector('[role=dialog]');
    expect(dialog).toBeTruthy();
    expect((dialog.querySelector('img') as HTMLImageElement).getAttribute('src')).toBe(
      '/api/admin/media/abc/preview',
    );
    expect(dialog.textContent).toContain('Carte · 12:7');
    expect(dialog.querySelector('[data-testid=breadcrumb]')?.textContent).toContain(
      'Actions › Recadrer',
    );
    button('Déplacer vers le haut')!.click();
    await wait(fixture);

    button('Appliquer le recadrage')!.click();
    await wait(fixture);
    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.method).toBe('PATCH');
    expect(httpRequest.request.body).toEqual({
      version: 7,
      crop: { x: 0, y: 363, w: 4000, h: 2333 },
    });
    httpRequest.flush({ ...photo, version: 8, crop: { x: 0, y: 333, w: 4000, h: 2333 } });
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

  it('« Réinitialiser » puis « Appliquer » envoie crop: null (recadrage automatique)', async () => {
    await open({ ...photo, crop: { x: 10, y: 10, w: 2000, h: 1167 } });
    button('Recadrer')!.click();
    await wait(fixture);

    button('Réinitialiser')!.click();
    await wait(fixture);
    button('Appliquer le recadrage')!.click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.body).toEqual({ version: 7, crop: null });
    httpRequest.flush({ ...photo, version: 8 });
  });

  it('affiche le refus de l’API et ferme la fenêtre, la photo reste inchangée', async () => {
    await open(photo);
    button('Recadrer')!.click();
    await wait(fixture);
    button('Appliquer le recadrage')!.click();
    await wait(fixture);

    http
      .expectOne('/api/admin/media/abc')
      .flush(
        { detail: 'La zone choisie doit respecter le format 12:7.' },
        { status: 422, statusText: 'x' },
      );
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'format 12:7',
    );
    expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
    expect(fixture.componentInstance.chosen()).toEqual(photo);
  });

  it('un logo SVG n’a pas de bouton « Recadrer »', async () => {
    await open({ ...photo, typeMime: 'image/svg+xml', previewComplete: null });

    expect(button('Recadrer')).toBeUndefined();
    expect(button('Changer')).toBeDefined();
  });

  it('SPEC 003.1 US3 : action mise en avant → deux onglets et PATCH {crop, featuredCrop}', async () => {
    await open(photo, true);
    button('Recadrer')!.click();
    await wait(fixture);

    const tabs = Array.from(fixture.nativeElement.querySelectorAll('[role=tab]')) as HTMLElement[];
    expect(tabs.map((t) => t.textContent?.trim())).toEqual([
      'Carte · 12:7',
      'Mise en avant · 16:9',
    ]);
    tabs[1].click();
    await wait(fixture);
    button('Déplacer vers le haut')!.click();
    await wait(fixture);
    button('Appliquer le recadrage')!.click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.body).toEqual({
      version: 7,
      crop: null,
      featuredCrop: { x: 0, y: 405, w: 4000, h: 2250 },
    });
    httpRequest.flush({ ...photo, version: 8 });
  });

  it('SPEC 003.1 US3-2 : action non mise en avant → un seul format, la mention, PATCH {crop}', async () => {
    await open(photo, false);
    button('Recadrer')!.click();
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=tablist]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Mettez l’action en avant pour régler aussi le grand format (16:9).',
    );
    button('Appliquer le recadrage')!.click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.body).toEqual({ version: 7, crop: null });
    httpRequest.flush({ ...photo, version: 8 });
  });
});
