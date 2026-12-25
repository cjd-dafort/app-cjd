import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiProgressBar } from './progress-bar';

@Component({
  imports: [UiProgressBar],
  template: `
    <ui-progress-bar id="half" [value]="92" label="92 % du montant reçu dépensé" />
    <ui-progress-bar id="over" [value]="240" label="240 % du montant reçu dépensé" />
    <ui-progress-bar id="large" [value]="50" [large]="true" label="50 % du montant reçu dépensé" />
  `,
})
class Host {}

describe('UiProgressBar', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('remplit selon la valeur et plafonne à 100 %', () => {
    const root = create();
    const fill = (id: string) => root.querySelector<HTMLElement>(`#${id} [role="img"] > div`)!;
    expect(fill('half').style.inlineSize).toBe('92%');
    expect(fill('over').style.inlineSize).toBe('100%');
    expect(fill('over').className).toContain('bg-error');
    expect(root.querySelector('#half [role="img"]')!.getAttribute('aria-label')).toBe(
      '92 % du montant reçu dépensé',
    );
  });

  it('grande jauge : 10 px au lieu de 8 (BO-*-Subvention)', () => {
    const root = create();
    const track = (id: string) => root.querySelector(`#${id} [role="img"]`)!.classList;
    expect(track('large')).toContain('h-2.5');
    expect(track('half')).toContain('h-2');
  });

  it('est accessible', async () => {
    await verifyAccessibility(create());
  });
});
