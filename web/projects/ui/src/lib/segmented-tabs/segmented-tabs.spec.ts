import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiSegmentedTabs, UiTab } from './segmented-tabs';

@Component({
  imports: [UiSegmentedTabs],
  template: `
    <div [attr.dir]="dir()">
      <ui-segmented-tabs
        label="Langue de saisie"
        idPrefix="tab"
        [tabs]="tabs"
        [(selected)]="selected"
        [panelFor]="panel"
      />
      <div id="panel" role="tabpanel" [attr.aria-labelledby]="'tab-' + selected()">contenu</div>
    </div>
  `,
})
class Host {
  readonly dir = signal<'ltr' | 'rtl'>('ltr');
  readonly selected = signal('fr');
  readonly tabs: UiTab[] = [
    { value: 'fr', label: 'Français' },
    { value: 'ar', label: 'العربية', lang: 'ar', marker: 'Traduction incomplète' },
    { value: 'x', label: 'Autre' },
  ];
  readonly panel = () => 'panel';
}

describe('UiSegmentedTabs', () => {
  function create() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  function tab(root: HTMLElement, value: string): HTMLButtonElement {
    return root.querySelector(`#tab-${value}`) as HTMLButtonElement;
  }

  it('marque l’onglet choisi et ne laisse que lui dans l’ordre de tabulation', () => {
    const { root } = create();
    expect(tab(root, 'fr').getAttribute('aria-selected')).toBe('true');
    expect(tab(root, 'fr').tabIndex).toBe(0);
    expect(tab(root, 'ar').tabIndex).toBe(-1);
    expect(tab(root, 'ar').getAttribute('lang')).toBe('ar');
    expect(tab(root, 'ar').getAttribute('aria-controls')).toBe('panel');
  });

  it('change de sélection au clic', () => {
    const { fixture, root } = create();
    tab(root, 'ar').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()).toBe('ar');
  });

  it('suit les flèches, Début et Fin, inversées en arabe', () => {
    const { fixture, root } = create();
    const press = (key: string) => {
      root
        .querySelector('[role="tablist"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
      return fixture.componentInstance.selected();
    };
    expect(press('ArrowRight')).toBe('ar');
    expect(press('End')).toBe('x');
    expect(press('ArrowRight')).toBe('fr');
    expect(press('Home')).toBe('fr');
    fixture.componentInstance.dir.set('rtl');
    fixture.detectChanges();
    tab(root, 'fr').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()).toBe('ar');
  });

  it('affiche la pastille avec son texte accessible', () => {
    const { root } = create();
    expect(tab(root, 'ar').querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
      'Traduction incomplète',
    );
    expect(tab(root, 'fr').querySelector('[role="img"]')).toBeNull();
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create().root);
  });
});
