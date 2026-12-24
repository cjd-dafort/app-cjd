import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { verifyAccessibility } from '../testing/axe';
import { MediaPicker } from './media-picker';

const logo = {
  id: 'abc',
  typeMime: 'image/svg+xml',
  ratio: '1:1',
  preview: '/media/abc.svg',
  altFr: null,
  altAr: null,
  variants: [],
  version: 1,
} as unknown as Media;

describe('MediaPicker, variante logo (SPEC 007.2)', () => {
  async function open(media: Media | null) {
    TestBed.configureTestingModule({
      imports: [MediaPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(MediaPicker);
    fixture.componentRef.setInput('slot', 'PARTNER_LOGO');
    fixture.componentRef.setInput('variant', 'logo');
    fixture.componentRef.setInput('label', 'Logo');
    fixture.componentRef.setInput('media', media);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('montre le logo entier et « Remplacer », sans description ni suppression', async () => {
    const root = await open(logo);

    expect(root.querySelector('img')!.classList).toContain('object-contain');
    expect(root.textContent).toContain('Remplacer');
    expect(root.textContent).toContain('SVG ou PNG transparent');
    expect(root.querySelector('textarea')).toBeNull();
    expect(root.textContent).not.toContain('Supprimer la photo');
    await verifyAccessibility(root);
  });

  it('propose de choisir un logo quand il n’y en a pas', async () => {
    const root = await open(null);

    expect(root.textContent).toContain('Aucun logo');
    expect(root.textContent).toContain('Choisir un logo');
    await verifyAccessibility(root);
  });
});
