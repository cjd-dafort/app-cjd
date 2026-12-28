import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BoMobileBar } from './bo-mobile-bar';

describe('bo-mobile-bar', () => {
  it('donne le titre de l’écran et un retour nommé', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(BoMobileBar);
    fixture.componentRef.setInput('title', 'Mon compte');
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')!.textContent).toContain('Mon compte');
    expect(page.querySelector('a')!.getAttribute('aria-label')).toBe('Retour');
    expect(page.querySelector('a')!.getAttribute('href')).toBe('/more');
  });
});
