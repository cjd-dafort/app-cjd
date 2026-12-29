import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { verifyAccessibility } from '../testing/axe';
import { MediaPicker } from './media-picker';

const MEDIA = {
  id: 'abc',
  version: 1,
  slot: 'ACTION',
  typeMime: 'image/jpeg',
  ratio: '12:7',
  preview: '/media/abc.jpg',
  altFr: null,
  altAr: null,
  variants: [],
} as unknown as Media;

@Component({
  imports: [MediaPicker],
  template: `<ui-media-picker
    variant="controls"
    slot="ACTION"
    label="Photo et aperçu"
    idBase="photo"
    [(media)]="chosen"
    ><p id="preview">Carte</p></ui-media-picker
  >`,
})
class Parent {
  readonly chosen = signal<Media | null>(null);
}

describe('MediaPicker, variante controls (SPEC 006.3)', () => {
  it('sans vignette : boutons, aperçu projeté, puis descriptions de la photo', async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const choose = () => root.querySelector('#photo-choose')!.textContent!.trim();
    expect(choose()).toBe('Ajouter une photo');
    expect(root.querySelector('#preview')).not.toBeNull();
    expect(root.textContent).not.toContain('Recadrer');
    await verifyAccessibility(root);

    fixture.componentInstance.chosen.set(MEDIA);
    fixture.detectChanges();
    expect(choose()).toBe('Remplacer');
    expect(root.textContent).toContain('Recadrer');
    expect(root.querySelector('img')).toBeNull();
    const alt = root.querySelector('#photo-alt-fr') as HTMLTextAreaElement;
    alt.value = 'Des élèves';
    alt.dispatchEvent(new Event('input'));
    alt.dispatchEvent(new Event('blur'));
    const request = TestBed.inject(HttpTestingController).expectOne('/api/admin/media/abc');
    expect(request.request.body.altFr).toBe('Des élèves');
    request.flush({ ...MEDIA, altFr: 'Des élèves' });
    await verifyAccessibility(root);
  });
});
