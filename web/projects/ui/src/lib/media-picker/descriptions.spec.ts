import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { MediaPicker } from './media-picker';

const base = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '3:2',
  apercu: '/media/abc-480.jpg',
  variantes: [],
  version: 4,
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

describe('MediaPicker — descriptions', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  const champ = (suffixe: string) =>
    fixture.nativeElement.querySelector(`textarea[id$="-${suffixe}"]`) as HTMLTextAreaElement;

  async function ouvrir(media: Media | null) {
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

  it('n’affiche aucun champ tant qu’il n’y a pas de photo', async () => {
    await ouvrir(null);

    expect(fixture.nativeElement.querySelectorAll('textarea').length).toBe(0);
  });

  it('montre deux champs libellés et « Description manquante » tant que le français est vide', async () => {
    await ouvrir({ ...base, altFr: null, altAr: null });

    const fr = champ('alt-fr');
    const ar = champ('alt-ar');
    expect(fixture.nativeElement.querySelector(`label[for="${fr.id}"]`).textContent).toContain(
      'Description de la photo (français)',
    );
    expect(fixture.nativeElement.querySelector(`label[for="${ar.id}"]`).textContent).toContain(
      'Description de la photo (arabe)',
    );
    expect(ar.getAttribute('dir')).toBe('rtl');
    expect(ar.getAttribute('lang')).toBe('ar');
    expect(fixture.nativeElement.textContent).toContain('Description manquante');
    // L'arabe manquant n'est qu'une information, pas une erreur.
    expect(fixture.nativeElement.textContent).toContain('Facultative');
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
    expect(fr.getAttribute('aria-describedby')).toBe(`${fr.id.replace('alt-fr', 'aide-alt-fr')}`);
  });

  it('enregistre la description à la sortie du champ avec la version du média', async () => {
    await ouvrir({ ...base, altFr: null, altAr: null });
    const fr = champ('alt-fr');

    fr.value = '  Les jeunes du club  ';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/medias/abc');
    expect(requete.request.method).toBe('PATCH');
    expect(requete.request.body).toEqual({ version: 4, altFr: 'Les jeunes du club' });
    requete.flush({ ...base, altFr: 'Les jeunes du club', altAr: null, version: 5 });
    await attendre(fixture);

    expect(fixture.componentInstance.choisi()?.version).toBe(5);
    expect(fixture.nativeElement.textContent).not.toContain('Description manquante');
    expect(fixture.nativeElement.textContent).toContain('Lue par les personnes');
  });

  it('n’envoie rien quand la description n’a pas changé', async () => {
    await ouvrir({ ...base, altFr: 'Déjà décrite', altAr: null });

    champ('alt-fr').dispatchEvent(new Event('blur'));
    await attendre(fixture);

    http.expectNone('/api/admin/medias/abc');
  });

  it('vide la description arabe avec null et garde la saisie en cas de refus', async () => {
    await ouvrir({ ...base, altFr: 'Français', altAr: 'عربي' });
    const ar = champ('alt-ar');

    ar.value = '';
    ar.dispatchEvent(new Event('input'));
    ar.dispatchEvent(new Event('blur'));
    await attendre(fixture);
    const requete = http.expectOne('/api/admin/medias/abc');
    expect(requete.request.body).toEqual({ version: 4, altAr: null });
    requete.flush(
      {
        detail: 'Ce média a été modifié entre-temps. Rechargez-le avant de continuer.',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await attendre(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'modifié entre-temps',
    );
    expect(champ('alt-ar').value).toBe(''); // la saisie n'est pas perdue
  });

  it('affiche le message du champ quand l’API refuse la description', async () => {
    await ouvrir({ ...base, altFr: null, altAr: null });
    const fr = champ('alt-fr');
    fr.value = 'a';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    await attendre(fixture);

    http.expectOne('/api/admin/medias/abc').flush(
      {
        detail: 'La description ne doit pas dépasser 300 caractères.',
        erreurs: [
          { champ: 'altFr', message: 'La description ne doit pas dépasser 300 caractères.' },
        ],
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    await attendre(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      '300 caractères',
    );
  });
});
