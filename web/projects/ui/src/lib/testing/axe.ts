import axe from 'axe-core';

/**
 * Passe axe-core (WCAG 2.2 AA) sur un fragment et échoue en listant les violations. Les contrastes (`color-contrast`)
 * et les règles de page entière sont désactivés : jsdom ne calcule pas les styles ; les contrastes sont vérifiés dans
 * le vrai navigateur par Playwright (`web/e2e/support.ts`).
 */
export async function verifierAccessibilite(racine: HTMLElement): Promise<void> {
  const resultat = await axe.run(racine, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    },
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
      'landmark-one-main': { enabled: false },
      'page-has-heading-one': { enabled: false },
    },
  });
  const violations = resultat.violations.map(
    (v) =>
      `${v.id} (${v.impact}) : ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' ; ')}`,
  );
  expect(violations).toEqual([]);
}
