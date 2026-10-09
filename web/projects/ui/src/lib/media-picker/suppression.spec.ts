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
  apercu: '/media/abc-480.jpg',
  altFr: 'Les jeunes du club',
  altAr: null,
  variantes: [],
  version: 3,
} as unknown as Media;

@Component({
  imports: [MediaPicker],
  template: `<cjd-media-picker emplacement="ACTION" [(media)]="choisi" />`,
})
class Parent {
  readonly choisi = signal<Media | null>(photo);
}

async function attendre(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('MediaPicker — suppression', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  const bouton = (nom: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === nom,
    ) as HTMLButtonElement | undefined;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    await attendre(fixture);
  });

  afterEach(() => http.verify());

  it('demande confirmation avant de supprimer ; « Annuler » ne supprime rien', async () => {
    expect(bouton('Supprimer la photo')!.className).toContain('min-h-11'); // zone tactile ≥ 44 px

    bouton('Supprimer la photo')!.click();
    await attendre(fixture);
    expect(fixture.nativeElement.textContent).toContain('Supprimer définitivement cette photo ?');
    bouton('Annuler')!.click();
    await attendre(fixture);

    http.expectNone('/api/admin/medias/abc');
    expect(fixture.componentInstance.choisi()).toEqual(photo);
    expect(bouton('Supprimer la photo')).toBeDefined();
  });

  it('supprime la photo et vide le sélecteur sur 204', async () => {
    bouton('Supprimer la photo')!.click();
    await attendre(fixture);
    bouton('Oui, supprimer')!.click();
    await attendre(fixture);

    const requete = http.expectOne('/api/admin/medias/abc');
    expect(requete.request.method).toBe('DELETE');
    requete.flush(null, { status: 204, statusText: 'No Content' });
    await attendre(fixture);

    expect(fixture.componentInstance.choisi()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Aucune photo');
    expect(fixture.nativeElement.querySelectorAll('textarea').length).toBe(0);
  });

  it('sur 409, dit quels contenus utilisent la photo et la garde', async () => {
    bouton('Supprimer la photo')!.click();
    await attendre(fixture);
    bouton('Oui, supprimer')!.click();
    await attendre(fixture);

    http.expectOne('/api/admin/medias/abc').flush(
      {
        detail: 'Cette photo est encore utilisée par : Distribution de fournitures, Salou Camara.',
        usages: [
          { type: 'ACTION', contenuId: '42', libelle: 'Distribution de fournitures' },
          { type: 'MEMBRE', contenuId: '7', libelle: 'Salou Camara' },
        ],
      },
      { status: 409, statusText: 'Conflict' },
    );
    await attendre(fixture);

    const alerte = fixture.nativeElement.querySelector('[role=alert]') as HTMLElement;
    expect(alerte.textContent).toContain('encore utilisée');
    const lignes = Array.from(alerte.querySelectorAll('li')).map((li) => li.textContent?.trim());
    expect(lignes).toEqual(['Distribution de fournitures', 'Salou Camara']);
    expect(fixture.componentInstance.choisi()).toEqual(photo);
    expect(bouton('Supprimer la photo')).toBeDefined();
  });
});
