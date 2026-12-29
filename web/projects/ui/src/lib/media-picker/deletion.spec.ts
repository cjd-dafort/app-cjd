import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Media } from '../media.models';
import { MediaPicker } from './media-picker';

const photo = {
  id: 'abc',
  typeMime: 'image/jpeg',
  ratio: '12:7',
  preview: '/media/abc-480.jpg',
  altFr: 'Les jeunes du club',
  altAr: null,
  variants: [],
  version: 3,
} as unknown as Media;

@Component({
  imports: [MediaPicker],
  template: `<ui-media-picker slot="ACTION" [(media)]="chosen" />`,
})
class Parent {
  readonly chosen = signal<Media | null>(photo);
}

async function wait(fixture: ComponentFixture<unknown>) {
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('MediaPicker — suppression', () => {
  let fixture: ComponentFixture<Parent>;
  let http: HttpTestingController;

  const button = (name: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (b) => (b as HTMLElement).textContent?.trim() === name,
    ) as HTMLButtonElement | undefined;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Parent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Parent);
    http = TestBed.inject(HttpTestingController);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  it('demande confirmation avant de supprimer ; « Annuler » ne supprime rien', async () => {
    expect(button('Supprimer la photo')!.className).toContain('min-h-11'); // zone tactile ≥ 44 px

    button('Supprimer la photo')!.click();
    await wait(fixture);
    expect(fixture.nativeElement.textContent).toContain('Supprimer définitivement cette photo ?');
    button('Annuler')!.click();
    await wait(fixture);

    http.expectNone('/api/admin/media/abc');
    expect(fixture.componentInstance.chosen()).toEqual(photo);
    expect(button('Supprimer la photo')).toBeDefined();
  });

  it('supprime la photo et vide le sélecteur sur 204', async () => {
    button('Supprimer la photo')!.click();
    await wait(fixture);
    button('Oui, supprimer')!.click();
    await wait(fixture);

    const httpRequest = http.expectOne('/api/admin/media/abc');
    expect(httpRequest.request.method).toBe('DELETE');
    httpRequest.flush(null, { status: 204, statusText: 'No Content' });
    await wait(fixture);

    expect(fixture.componentInstance.chosen()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Aucune photo');
    expect(fixture.nativeElement.querySelectorAll('textarea').length).toBe(0);
  });

  it('sur 409, dit quels contenus utilisent la photo et la garde', async () => {
    button('Supprimer la photo')!.click();
    await wait(fixture);
    button('Oui, supprimer')!.click();
    await wait(fixture);

    http.expectOne('/api/admin/media/abc').flush(
      {
        detail: 'Cette photo est encore utilisée par : Distribution de fournitures, Salou Camara.',
        usages: [
          { type: 'ACTION', contentId: '42', label: 'Distribution de fournitures' },
          { type: 'MEMBER', contentId: '7', label: 'Salou Camara' },
        ],
      },
      { status: 409, statusText: 'Conflict' },
    );
    await wait(fixture);

    const alert = fixture.nativeElement.querySelector('[role=alert]') as HTMLElement;
    expect(alert.textContent).toContain('encore utilisée');
    const rows = Array.from(alert.querySelectorAll('li')).map((li) => li.textContent?.trim());
    expect(rows).toEqual(['Distribution de fournitures', 'Salou Camara']);
    expect(fixture.componentInstance.chosen()).toEqual(photo);
    expect(button('Supprimer la photo')).toBeDefined();
  });
});
