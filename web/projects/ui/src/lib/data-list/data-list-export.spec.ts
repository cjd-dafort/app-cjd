import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiDataListExport } from './data-list-export';

describe('UiDataListExport', () => {
  function create(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(UiDataListExport);
    fixture.componentRef.setInput('total', 52);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    const formats: string[] = [];
    fixture.componentInstance.export.subscribe((f) => formats.push(f));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    const toggle = root.querySelector<HTMLButtonElement>('[data-list-export]')!;
    const click = (element: HTMLElement) => {
      element.click();
      fixture.detectChanges();
    };
    const items = () => [...root.querySelectorAll<HTMLButtonElement>('[role=group] button')];
    return { fixture, root, toggle, click, items, formats };
  }

  it('propose les deux formats et annonce tout le résultat (US4-1)', () => {
    const { root, toggle, click, items, formats } = create();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    click(toggle);
    expect(items().map((b) => b.textContent!.trim())).toEqual(['Excel (.xlsx)', 'PDF à imprimer']);
    expect(root.querySelector('[data-list-export-note]')!.textContent).toBe(
      '52 lignes, filtres compris',
    );
    click(items()[1]);
    expect(formats).toEqual(['pdf']);
    expect(items()).toEqual([]);
    expect(document.activeElement).toBe(toggle);
  });

  it('annonce la sélection quand il y en a une (US4-2)', () => {
    const { root, toggle, click } = create({ selectedCount: 3 });
    click(toggle);
    expect(root.querySelector('[data-list-export-note]')!.textContent).toBe(
      '3 lignes sélectionnées',
    );
  });

  it('Échap ferme le menu, rend le focus et ne remonte pas à la liste', () => {
    const { fixture, root, toggle, click, items } = create();
    const above = vi.fn();
    document.body.addEventListener('keydown', above);
    click(toggle);
    items()[0].focus();
    items()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(items()).toEqual([]);
    expect(document.activeElement).toBe(toggle);
    expect(above).not.toHaveBeenCalled();
    document.body.removeEventListener('keydown', above);
    root.remove();
  });

  it('un clic ailleurs ferme le menu ; un export en cours bloque le bouton', () => {
    const { fixture, toggle, click, items } = create();
    click(toggle);
    document.body.click();
    fixture.detectChanges();
    expect(items()).toEqual([]);
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    click(toggle);
    expect(items()).toEqual([]);
    expect(toggle.textContent).toContain('Export en cours');
  });

  it('est accessible (axe), menu ouvert', async () => {
    const { root, toggle, click } = create();
    click(toggle);
    await verifyAccessibility(root);
  });
});
