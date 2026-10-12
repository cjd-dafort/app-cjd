import { APIRequestContext, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  resetAbout,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 008, US7 — « Qui sommes-nous » en format mobile ET desktop : un administrateur modifie les textes FR et AR et les
 * missions, le site les montre dans la minute ; un éditeur ne voit que la lecture seule. Pile de développement requise.
 */
test.afterAll(() => {
  resetAbout(); // avant cleanAccounts : `about.updated_by` référence `users`
  cleanAccounts();
});

const isDesktop = () => test.info().project.name === 'desktop';

async function siteHtml(request: APIRequestContext, path: string): Promise<string> {
  return (await request.get(`${SITE_URL}${path}`)).text();
}

test('un administrateur modifie « Qui sommes-nous » et le site suit', async ({ page, request }) => {
  test.setTimeout(240_000);
  const unique = randomUUID().slice(0, 6);
  await signIn(page, request, 'ADMIN');

  await page.goto('/admin/about');
  await expect(page.getByRole('heading', { name: 'Qui sommes-nous' })).toBeVisible();
  await expect(page.locator('body')).toContainText('publiés immédiatement');
  await expectNoHorizontalScroll(page, 'écran Qui sommes-nous');

  // Français (toujours visible sur ordinateur ; premier onglet au téléphone).
  await page.locator('#about-title-fr').fill(`Titre ${unique}`);
  await page.locator('#about-presentation-fr').fill(`Présentation ${unique}`);
  await page.locator('#about-vision-fr').fill(`Vision ${unique}`);
  await page.locator('#about-action-area-fr').fill(`Zone ${unique}`);
  await page.locator('#about-mission-add').click();
  await page.locator('#about-mission-add').click();
  await page.locator('input[id^="mission-fr-"]').first().fill(`Mission A ${unique}`);
  await page.locator('input[id^="mission-fr-"]').nth(1).fill(`Mission B ${unique}`);

  // Un champ trop long est refusé à côté du champ ; rien n'est perdu.
  await page.locator('#about-title-fr').fill('x'.repeat(91));
  await page.locator('#about-save').click();
  await expect(page.locator('#about-title-fr-error')).toBeVisible();
  await page.locator('#about-title-fr').fill(`Titre ${unique}`);

  // Arabe.
  if (!isDesktop()) {
    await page.locator('#about-tab-ar').click();
  }
  await page.locator('#about-title-ar').fill(`عنوان ${unique}`);
  await page.locator('#about-vision-ar').fill(`رؤية ${unique}`);
  await page.locator('input[id^="mission-ar-"]').first().fill(`مهمة ${unique}`);

  await page.locator('#about-save').click();
  await expect(page.locator('#about-message')).toContainText('Enregistré');

  await expect
    .poll(() => siteHtml(request, '/fr'), { timeout: 70_000 })
    .toContain(`Vision ${unique}`);
  const fr = await siteHtml(request, '/fr');
  expect(fr).toContain(`Titre ${unique}`);
  expect(fr).toContain(`Mission B ${unique}`);
  expect(fr.indexOf(`Mission A ${unique}`)).toBeLessThan(fr.indexOf(`Mission B ${unique}`));
  const ar = await siteHtml(request, '/ar');
  expect(ar).toContain(`رؤية ${unique}`);
  expect(ar).toContain(`مهمة ${unique}`);
  expect(ar).not.toContain(`Mission B ${unique}`); // sans traduction : masquée, jamais en français

  await verifyAccessibility(page, 'écran Qui sommes-nous');

  // L'ordre des missions : la seconde monte, le site suit.
  await page.locator('[id$="-up"]').nth(1).click();
  await page.locator('#about-save').click();
  await expect(page.locator('#about-message')).toContainText('Enregistré');
  await expect
    .poll(
      async () => {
        const html = await siteHtml(request, '/fr');
        return html.indexOf(`Mission B ${unique}`) < html.indexOf(`Mission A ${unique}`);
      },
      { timeout: 70_000 },
    )
    .toBe(true);
});

test('un éditeur voit « Qui sommes-nous » en lecture seule', async ({ page, request }) => {
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/about');
  await expect(page.locator('#about-readonly')).toContainText('Lecture seule');
  await expect(page.locator('#about-title-fr')).toBeDisabled();
  await expect(page.locator('#about-save')).toHaveCount(0);
  await expect(page.locator('#about-mission-add')).toHaveCount(0);
});
