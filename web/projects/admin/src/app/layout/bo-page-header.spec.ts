import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { BoPageHeader } from './bo-page-header';

@Component({
  imports: [BoPageHeader],
  template: `<bo-page-header title="Actions"
    ><button type="button">Nouvelle action</button></bo-page-header
  >`,
})
class Host {}

describe('BoPageHeader', () => {
  it('affiche le titre en h1 et projette les actions', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('h1')!.textContent).toBe('Actions');
    expect(page.querySelector('header button')!.textContent).toContain('Nouvelle action');
    await verifyAccessibility(page);
  });
});
