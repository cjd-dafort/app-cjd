/** Ce qu'un écran déclare de sa liste ; le reste est commun (SPEC 011.2, FR-001). */
export interface ListExpectation {
  tabs: string[];
  columns: string[];
  filters: string[];
}

/** Vérifie qu'un écran suit le modèle commun des listes : mêmes éléments, nommés, à la même place (SC-001). */
export function checkListContract(root: HTMLElement, expected: ListExpectation): void {
  const list = root.querySelector('ui-data-list section')!;
  const names = (selector: string) =>
    [...list.querySelectorAll(selector)].map((e) =>
      (e.getAttribute('aria-label') ?? e.textContent!).replace(/[\d\s\u202f]+$/, '').trim(),
    );
  expect(names('[role=tab]')).toEqual(expected.tabs);
  expect(names('thead th').slice(1)).toEqual(expected.columns);
  expect(names('select[id^="list-filter-"]')).toEqual(expected.filters);

  // Même ordre pour toutes les listes : onglets, export, recherche, filtres, tableau, pagination.
  const order = [
    '[role=tablist]',
    '[data-list-export]',
    'input[type=search]',
    'select[id^="list-filter-"]',
    'table',
    '[data-list-range]',
    'nav[aria-label="Pagination"]',
  ].map((selector) => list.querySelector(selector)!);
  order.reduce((before, after) => {
    expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    return after;
  });

  expect(list.querySelectorAll('thead th[aria-sort]:not([aria-sort="none"])')).toHaveLength(1);
  for (const row of list.querySelectorAll('tbody tr')) {
    expect(row.querySelector('input[type=checkbox]')!.getAttribute('aria-label')).toMatch(
      /^Sélectionner ./,
    );
    expect(row.querySelector('th[scope=row] button')!.getAttribute('aria-expanded')).toBeTruthy();
  }
  // « Auto » est le choix par défaut (FR-006).
  expect(list.querySelector<HTMLOptionElement>('option[value=auto]')!.selected).toBe(true);
}
