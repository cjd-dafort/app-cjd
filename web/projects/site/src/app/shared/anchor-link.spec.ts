import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AnchorLink } from './anchor-link';

@Component({
  imports: [AnchorLink],
  template: `<a cjdAnchor="contact">Contact</a>
    <a cjdAnchor="contact" anchorPage="/ar">Contact de l’accueil</a>`,
})
class Host {}

function hrefs(path: string): (string | null)[] {
  TestBed.configureTestingModule({
    providers: [{ provide: Location, useValue: { path: () => path } }],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a');
  return Array.from(links, (a) => a.getAttribute('href'));
}

describe('AnchorLink (SPEC 027, FR-014)', () => {
  it('garde la page affichée et sa langue, ou mène à la page demandée', () => {
    expect(hrefs('/ar')).toEqual(['/ar#contact', '/ar#contact']);
  });

  it('sur une autre page, garde celle-ci sauf page demandée', () => {
    expect(hrefs('/fr/transparence')).toEqual(['/fr/transparence#contact', '/ar#contact']);
  });

  it('garde les paramètres de l’aperçu', () => {
    expect(hrefs('/fr?preview=jeton')[0]).toBe('/fr?preview=jeton#contact');
  });
});
