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

  it('ne perd pas la description arabe tapée pendant l’enregistrement de la française', async () => {
    await ouvrir({ ...base, altFr: null, altAr: null });
    const fr = champ('alt-fr');
    fr.value = 'Les jeunes du club';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    await attendre(fixture);
    const enCours = http.expectOne('/api/admin/medias/abc'); // l'enregistrement du français est en vol

    const ar = champ('alt-ar');
    ar.value = 'شباب النادي'; // on passe au champ suivant sans attendre
    ar.dispatchEvent(new Event('input'));
    enCours.flush({ ...base, altFr: 'Les jeunes du club', altAr: null, version: 5 });
    await attendre(fixture);

    expect(champ('alt-ar').value).toBe('شباب النادي'); // la réponse du serveur ne réinitialise pas l'autre champ
    expect(champ('alt-fr').value).toBe('Les jeunes du club');
    // Puis la sortie du champ arabe l'enregistre avec la nouvelle version.
    ar.dispatchEvent(new Event('blur'));
    await attendre(fixture);
    const suite = http.expectOne('/api/admin/medias/abc');
    expect(suite.request.body).toEqual({ version: 5, altAr: 'شباب النادي' });
    suite.flush({ ...base, altFr: 'Les jeunes du club', altAr: 'شباب النادي', version: 6 });
    await attendre(fixture);
  });

  it('enchaîne deux descriptions : la seconde part avec la version rendue par la première', async () => {
    await ouvrir({ ...base, altFr: null, altAr: null });
    const fr = champ('alt-fr');
    const ar = champ('alt-ar');
    fr.value = 'Français';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    ar.value = 'عربي';
    ar.dispatchEvent(new Event('input'));
    ar.dispatchEvent(new Event('blur')); // sans attendre la réponse du français
    await attendre(fixture);

    const premiere = http.expectOne('/api/admin/medias/abc');
    expect(premiere.request.body).toEqual({ version: 4, altFr: 'Français' });
    premiere.flush({ ...base, altFr: 'Français', altAr: null, version: 5 });
    await new Promise((resolve) => setTimeout(resolve, 0)); // la file lance l'enregistrement suivant
    await attendre(fixture);

    const seconde = http.expectOne('/api/admin/medias/abc');
    expect(seconde.request.body).toEqual({ version: 5, altAr: 'عربي' }); // jamais la version 4 périmée (409)
    seconde.flush({ ...base, altFr: 'Français', altAr: 'عربي', version: 6 });
    await attendre(fixture);
    expect(fixture.componentInstance.choisi()?.version).toBe(6);
  });

  it('terminer() attend les enregistrements en vol et enregistre une description pas encore validée', async () => {
    await ouvrir({ ...base, altFr: null, altAr: null });
    const selecteur = fixture.debugElement.children[0].componentInstance as MediaPicker;
    const fr = champ('alt-fr');
    fr.value = 'Français';
    fr.dispatchEvent(new Event('input')); // le focus n'a pas encore quitté le champ : pas d'enregistrement

    let fini = false;
    const attente = selecteur.terminer().then(() => (fini = true));
    await attendre(fixture);
    const requete = http.expectOne('/api/admin/medias/abc');
    expect(requete.request.body).toEqual({ version: 4, altFr: 'Français' });
    expect(fini).toBe(false); // l'enregistrement est en vol : on attend

    requete.flush({ ...base, altFr: 'Français', altAr: null, version: 5 });
    await attente;

    expect(fini).toBe(true);
    expect(fixture.componentInstance.choisi()?.altFr).toBe('Français');
  });

  it('terminer() ne fait rien quand tout est déjà enregistré', async () => {
    await ouvrir({ ...base, altFr: 'Déjà', altAr: 'جاهز' });
    const selecteur = fixture.debugElement.children[0].componentInstance as MediaPicker;

    await selecteur.terminer();

    http.expectNone('/api/admin/medias/abc');
  });

  it('reprend les descriptions du nouveau média quand la photo change', async () => {
    await ouvrir({ ...base, altFr: 'Première', altAr: 'الأولى' });

    fixture.componentInstance.choisi.set({ ...base, id: 'autre', altFr: 'Seconde', altAr: null });
    await attendre(fixture);

    expect(champ('alt-fr').value).toBe('Seconde');
    expect(champ('alt-ar').value).toBe('');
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
