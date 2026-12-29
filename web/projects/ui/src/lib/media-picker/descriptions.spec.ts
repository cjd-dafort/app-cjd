import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { MediaPicker } from './media-picker';

const base = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '12:7',
  preview: '/media/abc-480.jpg',
  variants: [],
  version: 4,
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

describe('MediaPicker — descriptions', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  const field = (suffix: string) =>
    fixture.nativeElement.querySelector(`textarea[id$="-${suffix}"]`) as HTMLTextAreaElement;

  async function open(media: Media | null) {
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

  it('n’affiche aucun champ tant qu’il n’y a pas de photo', async () => {
    await open(null);

    expect(fixture.nativeElement.querySelectorAll('textarea').length).toBe(0);
  });

  it('montre deux champs libellés et « Description manquante » tant que le français est vide', async () => {
    await open({ ...base, altFr: null, altAr: null });

    const fr = field('alt-fr');
    const ar = field('alt-ar');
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
    expect(fr.getAttribute('aria-describedby')).toBe(`${fr.id.replace('alt-fr', 'help-alt-fr')}`);
  });

  it('enregistre la description à la sortie du champ avec la version du média', async () => {
    await open({ ...base, altFr: null, altAr: null });
    const fr = field('alt-fr');

    fr.value = '  Les jeunes du club  ';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.method).toBe('PATCH');
    expect(httpRequest.request.body).toEqual({ version: 4, altFr: 'Les jeunes du club' });
    httpRequest.flush({ ...base, altFr: 'Les jeunes du club', altAr: null, version: 5 });
    await wait(fixture);

    expect(fixture.componentInstance.chosen()?.version).toBe(5);
    expect(fixture.nativeElement.textContent).not.toContain('Description manquante');
    expect(fixture.nativeElement.textContent).toContain('Lue par les personnes');
  });

  it('ne perd pas la description arabe tapée pendant l’enregistrement de la française', async () => {
    await open({ ...base, altFr: null, altAr: null });
    const fr = field('alt-fr');
    fr.value = 'Les jeunes du club';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    await wait(fixture);
    const enCours = http.expectOne('/api/admin/media/abc'); // l'enregistrement du français est en vol

    const ar = field('alt-ar');
    ar.value = 'شباب النادي'; // on passe au champ suivant sans attendre
    ar.dispatchEvent(new Event('input'));
    enCours.flush({ ...base, altFr: 'Les jeunes du club', altAr: null, version: 5 });
    await wait(fixture);

    expect(field('alt-ar').value).toBe('شباب النادي'); // la réponse du serveur ne réinitialise pas l'autre champ
    expect(field('alt-fr').value).toBe('Les jeunes du club');
    // Puis la sortie du champ arabe l'enregistre avec la nouvelle version.
    ar.dispatchEvent(new Event('blur'));
    await wait(fixture);
    const suite = http.expectOne('/api/admin/media/abc');
    expect(suite.request.body).toEqual({ version: 5, altAr: 'شباب النادي' });
    suite.flush({ ...base, altFr: 'Les jeunes du club', altAr: 'شباب النادي', version: 6 });
    await wait(fixture);
  });

  it('enchaîne deux descriptions : la seconde part avec la version rendue par la première', async () => {
    await open({ ...base, altFr: null, altAr: null });
    const fr = field('alt-fr');
    const ar = field('alt-ar');
    fr.value = 'Français';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    ar.value = 'عربي';
    ar.dispatchEvent(new Event('input'));
    ar.dispatchEvent(new Event('blur')); // sans attendre la réponse du français
    await wait(fixture);

    const first = http.expectOne('/api/admin/media/abc');
    expect(first.request.body).toEqual({ version: 4, altFr: 'Français' });
    first.flush({ ...base, altFr: 'Français', altAr: null, version: 5 });
    await new Promise((resolve) => setTimeout(resolve, 0)); // la file lance l'enregistrement suivant
    await wait(fixture);

    const second = http.expectOne('/api/admin/media/abc');
    expect(second.request.body).toEqual({ version: 5, altAr: 'عربي' }); // jamais la version 4 périmée (409)
    second.flush({ ...base, altFr: 'Français', altAr: 'عربي', version: 6 });
    await wait(fixture);
    expect(fixture.componentInstance.chosen()?.version).toBe(6);
  });

  it('terminer() attend les enregistrements en vol et enregistre une description pas encore validée', async () => {
    await open({ ...base, altFr: null, altAr: null });
    const selector = fixture.debugElement.children[0].componentInstance as MediaPicker;
    const fr = field('alt-fr');
    fr.value = 'Français';
    fr.dispatchEvent(new Event('input')); // le focus n'a pas encore quitté le champ : pas d'enregistrement

    let finished = false;
    const pending = selector.finish().then(() => (finished = true));
    await wait(fixture);
    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.body).toEqual({ version: 4, altFr: 'Français' });
    expect(finished).toBe(false); // l'enregistrement est en vol : on attend

    httpRequest.flush({ ...base, altFr: 'Français', altAr: null, version: 5 });
    await pending;

    expect(finished).toBe(true);
    expect(fixture.componentInstance.chosen()?.altFr).toBe('Français');
  });

  it('terminer() ne fait rien quand tout est déjà enregistré', async () => {
    await open({ ...base, altFr: 'Déjà', altAr: 'جاهز' });
    const selector = fixture.debugElement.children[0].componentInstance as MediaPicker;

    await selector.finish();

    http.expectNone('/api/admin/media/abc');
  });

  it('reprend les descriptions du nouveau média quand la photo change', async () => {
    await open({ ...base, altFr: 'Première', altAr: 'الأولى' });

    fixture.componentInstance.chosen.set({ ...base, id: 'autre', altFr: 'Seconde', altAr: null });
    await wait(fixture);

    expect(field('alt-fr').value).toBe('Seconde');
    expect(field('alt-ar').value).toBe('');
  });

  it('n’envoie rien quand la description n’a pas changé', async () => {
    await open({ ...base, altFr: 'Déjà décrite', altAr: null });

    field('alt-fr').dispatchEvent(new Event('blur'));
    await wait(fixture);

    http.expectNone('/api/admin/media/abc');
  });

  it('vide la description arabe avec null et garde la saisie en cas de refus', async () => {
    await open({ ...base, altFr: 'Français', altAr: 'عربي' });
    const ar = field('alt-ar');

    ar.value = '';
    ar.dispatchEvent(new Event('input'));
    ar.dispatchEvent(new Event('blur'));
    await wait(fixture);
    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.body).toEqual({ version: 4, altAr: null });
    httpRequest.flush(
      {
        detail: 'Ce média a été modifié entre-temps. Rechargez-le avant de continuer.',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'modifié entre-temps',
    );
    expect(field('alt-ar').value).toBe(''); // la saisie n'est pas perdue
  });

  it('affiche le message du champ quand l’API refuse la description', async () => {
    await open({ ...base, altFr: null, altAr: null });
    const fr = field('alt-fr');
    fr.value = 'a';
    fr.dispatchEvent(new Event('input'));
    fr.dispatchEvent(new Event('blur'));
    await wait(fixture);

    http.expectOne('/api/admin/media/abc').flush(
      {
        detail: 'La description ne doit pas dépasser 300 caractères.',
        errors: [
          { field: 'altFr', message: 'La description ne doit pas dépasser 300 caractères.' },
        ],
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    await wait(fixture);

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      '300 caractères',
    );
  });
});
