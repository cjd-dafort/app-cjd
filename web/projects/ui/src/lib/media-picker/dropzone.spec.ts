import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { MediaPicker } from './media-picker';

/** Spec 017, US3 — glisser-déposer : mêmes contrôles que le choix par bouton, bouton toujours utilisable. */
@Component({
  imports: [MediaPicker],
  template: `<ui-media-picker slot="ACTION" [(media)]="chosen" />`,
})
class Parent {
  readonly chosen = signal<Media | null>(null);
}

const media = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '12:7',
  preview: '/media/x.jpg',
  altFr: null,
  variants: [],
} as unknown as Media;

const photo = (size = 1000, name = 'photo.jpg', type = 'image/jpeg') =>
  new File([new Uint8Array(size)], name, { type });

/** jsdom n'a pas de DataTransfer : on fabrique l'objet minimal que lisent les gestionnaires. */
function dragEvent(type: string, files: File[] = []): DragEvent {
  const event = new Event(type, { bubbles: true, cancelable: true }) as unknown as DragEvent;
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      types: files.length > 0 ? ['Files'] : [],
      files: Object.assign([...files], { item: (i: number) => files[i] ?? null }),
      dropEffect: 'none',
    },
  });
  return event;
}

describe('MediaPicker : glisser-déposer', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;
  let zone: HTMLElement;

  async function settle() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    await settle();
    zone = fixture.nativeElement.querySelector('[data-testid=dropzone]') as HTMLElement;
  });

  afterEach(() => http.verify());

  it('expose une zone de dépôt décrite par une aide, et garde le bouton « Choisir une photo »', () => {
    expect(zone).not.toBeNull();
    const help = fixture.nativeElement.querySelector(
      `#${zone.getAttribute('aria-describedby')}`,
    ) as HTMLElement;
    expect(help.textContent).toContain('Glissez une image ici');
    expect(fixture.nativeElement.textContent).toContain('Choisir une photo');
  });

  it('accepte une image déposée comme si elle était choisie par le bouton', async () => {
    zone.dispatchEvent(dragEvent('drop', [photo()]));
    await settle();
    const httpRequest = http.expectOne('/api/admin/media');
    expect((httpRequest.request.body as FormData).get('slot')).toBe('ACTION');
    httpRequest.flush(media);
    await settle();
    expect(fixture.componentInstance.chosen()).toEqual(media);
  });

  it('refuse un fichier qui n’est pas une image, sans rien envoyer', async () => {
    zone.dispatchEvent(dragEvent('drop', [photo(1000, 'notes.pdf', 'application/pdf')]));
    await settle();
    http.expectNone('/api/admin/media');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'n’est pas une image acceptée',
    );
  });

  it('refuse un fichier trop lourd, sans rien envoyer', async () => {
    zone.dispatchEvent(dragEvent('drop', [photo(16 * 1024 * 1024)]));
    await settle();
    http.expectNone('/api/admin/media');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'dépasse 15 Mo',
    );
  });

  it('retient le premier de plusieurs fichiers et le dit', async () => {
    zone.dispatchEvent(dragEvent('drop', [photo(1000, 'a.jpg'), photo(1000, 'b.jpg')]));
    await settle();
    const httpRequest = http.expectOne('/api/admin/media');
    expect(((httpRequest.request.body as FormData).get('file') as File).name).toBe('a.jpg');
    expect(fixture.nativeElement.textContent).toContain(
      'Un seul fichier à la fois : le premier est utilisé.',
    );
    httpRequest.flush(media);
  });

  it('signale le survol et le retire en quittant la zone', async () => {
    const over = dragEvent('dragover', [photo()]);
    zone.dispatchEvent(over);
    await settle();
    expect(over.defaultPrevented).toBe(true);
    expect(zone.getAttribute('data-dragging')).toBe('true');
    zone.dispatchEvent(dragEvent('dragleave'));
    await settle();
    expect(zone.getAttribute('data-dragging')).toBe('false');
  });

  it('neutralise un fichier lâché hors de la zone tant que le sélecteur existe', () => {
    const outside = dragEvent('drop', [photo()]);
    document.body.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(true);
    http.expectNone('/api/admin/media');
  });

  it('laisse le navigateur gérer les dépôts sans fichier (texte, liens)', () => {
    const text = dragEvent('drop');
    document.body.dispatchEvent(text);
    expect(text.defaultPrevented).toBe(false);
  });

  it('retire la garde de page à la destruction du composant', () => {
    fixture.destroy();
    const outside = dragEvent('drop', [photo()]);
    document.body.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
  });
});
