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

@Component({
  imports: [UiSegmentedTabs],
  template: `
    <ui-segmented-tabs
      label="Année scolaire"
      idPrefix="year"
      [tabs]="tabs"
      [(selected)]="selected"
      [maxColumns]="maxColumns()"
    />
  `,
})
class YearsHost {
  readonly selected = signal('2027');
  readonly maxColumns = signal<number | null>(3);
  readonly tabs: UiTab[] = [
    { value: '2027', label: '2027-2028 · 12' },
    { value: '2026', label: '2026-2027 · 4' },
    { value: '2025', label: '2025-2026 · 5' },
    { value: '2024', label: '2024-2025 · 3' },
  ];
}

describe('UiSegmentedTabs avec maxColumns', () => {
  function create() {
    const fixture = TestBed.createComponent(YearsHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const list = root.querySelector('[role="tablist"]') as HTMLElement;
    return { fixture, root, list };
  }

  it('limite le nombre de colonnes : le quatrième onglet passe à la ligne', () => {
    const { list } = create();
    expect(list.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))');
  });

  it('garde une colonne par onglet quand il y en a moins que le maximum', () => {
    const { fixture, list } = create();
    fixture.componentInstance.maxColumns.set(6);
    fixture.detectChanges();
    expect(list.style.gridTemplateColumns).toBe('repeat(4, minmax(0, 1fr))');
  });

  it('garde tous les onglets sur une ligne sans maxColumns (comportement historique)', () => {
    const { fixture, list } = create();
    fixture.componentInstance.maxColumns.set(null);
    fixture.detectChanges();
    expect(list.style.gridTemplateColumns).toBe('repeat(4, minmax(0, 1fr))');
  });

  it('la flèche droite passe du troisième au quatrième onglet, malgré le retour à la ligne', () => {
    const { fixture, list } = create();
    fixture.componentInstance.selected.set('2025');
    fixture.detectChanges();
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.selected()).toBe('2024');
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create().root);
  });
});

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
