import { TestBed } from '@angular/core/testing';
import { verifyAccessibility } from '../testing/axe';
import { UiDataListPager, pageNumbers, rangeLabel } from './data-list-pager';

describe('UiDataListPager', () => {
  function create(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(UiDataListPager);
    const all = { total: 52, page: 0, rows: 10, pageSize: 10, fit: 8, ...inputs };
    for (const [key, value] of Object.entries(all)) {
      fixture.componentRef.setInput(key, value);
    }
    const pages: number[] = [];
    const sizes: unknown[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => pages.push(p));
    fixture.componentInstance.pageSizeChange.subscribe((s) => sizes.push(s));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      root.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
    return { root, button, pages, sizes };
  }

  it('« 1 à 10 sur 52 », dernière page incomplète, « 0 résultat »', () => {
    expect(rangeLabel(0, 10, 52)).toBe('1 à 10 sur 52');
    expect(rangeLabel(5, 10, 52)).toBe('51 à 52 sur 52');
    expect(rangeLabel(0, 10, 0)).toBe('0 résultat');
  });

  it('toutes les pages jusqu’à 7, « … » au-delà', () => {
    expect(pageNumbers(0, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(pageNumbers(5, 12)).toEqual([0, null, 4, 5, 6, null, 11]);
    expect(pageNumbers(0, 12)).toEqual([0, 1, null, 11]);
  });

  it('première, précédente, numéros, suivante et dernière page (US1-8)', () => {
    const { button, pages } = create({ page: 2 });
    for (const name of [
      'Première page',
      'Page précédente',
      'Page 5',
      'Page suivante',
      'Dernière page',
    ]) {
      button(name).click();
    }
    expect(pages).toEqual([0, 1, 4, 3, 5]);
    expect(button('Page 3').getAttribute('aria-current')).toBe('page');
  });

  it('un bouton sans effet est désactivé et ne fait rien', () => {
    const { button, pages } = create({ page: 0 });
    expect(button('Première page').getAttribute('aria-disabled')).toBe('true');
    expect(button('Page précédente').getAttribute('aria-disabled')).toBe('true');
    expect(button('Page suivante').hasAttribute('aria-disabled')).toBe(false);
    button('Page précédente').click();
    button('Page 1').click();
    expect(pages).toEqual([]);
  });

  it('« Auto (8) » par défaut, puis 10, 25 ou 50 lignes (US1-2)', () => {
    const { root, sizes } = create({ pageSize: 'auto' });
    const select = root.querySelector('select')!;
    expect(select.selectedOptions[0].textContent).toBe('Auto (8)');
    select.value = '25';
    select.dispatchEvent(new Event('change'));
    select.value = 'auto';
    select.dispatchEvent(new Event('change'));
    expect(sizes).toEqual([25, 'auto']);
  });

  it('est accessible (axe)', async () => {
    await verifyAccessibility(create({ page: 5, total: 500 }).root);
  });
});
