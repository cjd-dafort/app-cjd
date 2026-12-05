import { Component, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CategoriesDialog } from './categories-dialog';
import { CATEGORIES, wait } from './cash.testing';

@Component({
  imports: [CategoriesDialog],
  template: `<bo-categories-dialog [open]="open()" (closed)="open.set(false)" />`,
})
class Host {
  readonly open = signal(true);
}

describe('CategoriesDialog (catégories, administrateur)', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/categories').flush(CATEGORIES);
    await wait(fixture);
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(selector: string) => root().querySelector<T>(selector)!;

  it('range les catégories par sens ; « Cotisation » ne se modifie pas ici', () => {
    expect(root().textContent).toContain('Recettes');
    expect(root().textContent).toContain('Dépenses');
    expect(root().querySelector('#category-edit-c2')).toBeNull();
    expect(root().textContent).toContain('Saisie par les cotisations');
    // Une catégorie utilisée ne se supprime pas.
    expect(root().querySelector('#category-delete-c1')).toBeNull();
    expect(q('#category-delete-c3')).toBeTruthy();
  });

  it('ajoute une catégorie bilingue', async () => {
    q<HTMLButtonElement>('#category-create').click();
    await wait(fixture);
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await wait(fixture);
    expect(root().textContent).toContain('Saisissez le nom en français');
    for (const [id, value] of [
      ['#category-name-fr', 'Transport (essai)'],
      ['#category-name-ar', 'نقل'],
    ]) {
      const input = q<HTMLInputElement>(id);
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await wait(fixture);
    const call = http.expectOne({ method: 'POST', url: '/api/admin/cashbook/categories' });
    expect(call.request.body).toEqual({
      nameFr: 'Transport (essai)',
      nameAr: 'نقل',
      direction: 'EXPENSE',
    });
    call.flush({ ...CATEGORIES[2], id: 'c9' });
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/categories').flush(CATEGORIES);
    await wait(fixture);
  });

  it('demande confirmation avant de supprimer une catégorie jamais utilisée', async () => {
    q<HTMLButtonElement>('#category-delete-c3').click();
    await wait(fixture);
    http.expectNone((r) => r.method === 'DELETE');
    expect(q('#category-delete-title').textContent).toContain('Supprimer la catégorie');
    q<HTMLButtonElement>('#category-delete-cancel').click();
    await wait(fixture);
    expect(root().querySelector('#category-delete-title')).toBeNull();

    q<HTMLButtonElement>('#category-delete-c3').click();
    await wait(fixture);
    q<HTMLButtonElement>('#category-delete-confirm').click();
    await wait(fixture);
    http.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/c3')).flush(null);
    await wait(fixture);
    http.expectOne('/api/admin/cashbook/categories').flush(CATEGORIES);
    await wait(fixture);
  });
});
