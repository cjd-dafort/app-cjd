import { Page, expect } from '@playwright/test';
import { verifyAccessibility } from './support';

export interface ListCase {
  /** Recherche en majuscules, avec ou sans accents ; au moins 11 résultats, pour avoir deux pages de 10. */
  search: string;
  results: number;
  /** Onglet qui contient tous ces résultats. */
  tab: string;
  /** Filtre (clé, libellé d'un choix) qui garde tous ces résultats. */
  filter: { key: string; option: string };
}

/**
 * Contrôle commun à toute liste du backoffice sur ordinateur (SPEC 011.2, SC-001) : recherche, tri, pagination,
 * onglets et fiche au clavier, sélection de tout le résultat, page sans défilement. À lancer sur l'écran ouvert ;
 * la recherche reste appliquée à la fin.
 */
export async function checkList(
  page: Page,
  { search, results, tab, filter }: ListCase,
): Promise<void> {
  const range = page.locator('[data-list-range]');
  const rows = page.locator('ui-data-list tbody tr');

  // Recherche sans accents ni majuscules ; le nombre de résultats est annoncé.
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(search);
  await expect(page.locator('ui-data-list [role=status]').first()).toContainText(
    `${results} résultats`,
  );
  await expect(page.getByRole('tab', { selected: true })).toContainText(String(results));

  // Pagination par 10.
  await page.getByLabel('Lignes par page').selectOption('10');
  await expect(range).toHaveText(`1 à 10 sur ${results}`);
  await page.getByRole('button', { name: 'Dernière page' }).click();
  await expect(range).toHaveText(`11 à ${results} sur ${results}`);
  await expect(page.getByRole('button', { name: 'Page suivante' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  // Tri : retour à la première page, sens annoncé, inversé au second clic.
  const header = page.locator('ui-data-list thead th[scope=col]').nth(2);
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(range).toHaveText(`1 à 10 sur ${results}`);
  await header.getByRole('button').click();
  await expect(header).toHaveAttribute('aria-sort', 'descending');

  // Filtre : retour à la première page, puis « Effacer » rend tout, recherche comprise.
  await page.getByRole('button', { name: 'Dernière page' }).click();
  await expect(range).toHaveText(`11 à ${results} sur ${results}`);
  await page.locator(`#list-filter-${filter.key}`).selectOption({ label: filter.option });
  await expect(range).toHaveText(`1 à 10 sur ${results}`);
  await page.getByRole('button', { name: 'Effacer', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: 'Rechercher' })).toBeFocused();
  await expect(page.getByRole('searchbox', { name: 'Rechercher' })).toHaveValue('');
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill(search);
  await expect(range).toHaveText(`1 à 10 sur ${results}`);

  // Fiche au clavier : ouverture, voisines jusqu'à la page suivante, Échap qui rend le focus à la ligne.
  const last = rows.nth(9).locator('th button');
  await last.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#list-detail-title')).toBeFocused();
  await verifyAccessibility(page, 'liste, fiche ouverte');
  await page.getByRole('button', { name: 'Ligne suivante' }).press('Enter');
  await expect(range).toHaveText(`11 à ${results} sur ${results}`);
  await expect(rows.first().locator('th button')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(rows.first().locator('th button')).toBeFocused();

  // Sélection de tout le résultat, gardée d'une page à l'autre.
  await page.getByRole('checkbox', { name: 'Tout sélectionner sur cette page' }).check();
  await page.getByRole('button', { name: `Sélectionner les ${results}` }).click();
  // Changer de page avant la réponse abandonne la sélection : on attend qu’elle soit là.
  await expect(page.locator('[data-list-selection]')).toContainText(
    `${results} lignes sélectionnées`,
  );
  await page.getByRole('button', { name: 'Première page' }).click();
  await expect(page.locator('[data-list-selection]')).toContainText(
    `${results} lignes sélectionnées`,
  );
  await page.getByRole('button', { name: 'Annuler la sélection' }).click();
  await expect(
    page.getByRole('checkbox', { name: 'Tout sélectionner sur cette page' }),
  ).toBeFocused();

  // Onglets aux flèches : un seul dans l'ordre de tabulation.
  const tabs = page.getByRole('tablist', { name: 'Vue' });
  await tabs.getByRole('tab').first().focus();
  const names = await tabs.getByRole('tab').allTextContents();
  const target = names.findIndex((name) => name.trim().startsWith(tab));
  for (let i = 1; i <= target; i++) {
    await page.keyboard.press('ArrowRight');
    await expect(tabs.getByRole('tab').nth(i)).toHaveAttribute('aria-selected', 'true');
  }
  await expect(tabs.getByRole('tab', { name: new RegExp(`^${tab}`) })).toBeFocused();
  await expect(range).toContainText(`sur ${results}`);

  await verifyAccessibility(page, 'liste');
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
    'la page ne défile pas',
  ).toBeLessThanOrEqual(0);
}
