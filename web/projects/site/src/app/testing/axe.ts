import axe from 'axe-core';

/**
 * Passe axe-core (WCAG 2.2 AA) sur un fragment de page et échoue en listant les violations.
 *
 * Désactivé ici : `color-contrast` (jsdom ne calcule pas les styles ; les contrastes sont vérifiés à partir des
 * jetons, voir specs/001-auth-utilisateurs/tasks.md T060 ; même utilitaire que `admin`) et les règles de page entière (`region`,
 * `landmark-one-main`, `page-has-heading-one`), que la coque de l'application fournit.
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
