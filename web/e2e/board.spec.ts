import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 007 — parcours P1 du bureau et des partenaires, en format mobile ET desktop : un administrateur ajoute un membre,
 * le retrouve sur le site FR et AR, le réordonne, l'archive, ajoute un partenaire avec lien, modifie un texte
 * « Devenir partenaire », puis supprime ce qu'il a créé. Un éditeur n'a ni suppression ni modification des textes. Pile
 * de développement requise (voir playwright.config.ts).
 */
test.afterAll(() => cleanAccounts());

const isDesktop = () => test.info().project.name === 'desktop';

async function logo(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1654a6';
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

async function siteHtml(request: APIRequestContext, path: string): Promise<string> {
  return (await request.get(`${SITE_URL}${path}`)).text();
}

/** Au téléphone, les sections sont des onglets ; sur ordinateur, elles sont toutes visibles. */
/**
 * Bouton en bas d'une fenêtre plein écran, activé au clavier (focus puis Entrée). En émulation mobile, après la saisie
 * d'un champ en bas de fenêtre, Chromium décale la zone visible (`visualViewport.offsetTop`) et le clic de Playwright
 * vise un bouton plus haut (« Enregistrer » intercepte le clic), alors que le bouton est bien à l'écran et touchable.
 */
async function activate(page: Page, selector: string) {
  const button = page.locator(selector);
  await button.focus();
  await page.keyboard.press('Enter');
}

async function section(page: Page, tab: 'board' | 'partners' | 'audiences') {
  if (!isDesktop()) {
    await page.locator(`#board-tab-${tab}`).click();
  }
}

test('un administrateur gère le bureau, les partenaires et les textes', async ({
  page,
  request,
}) => {
  test.setTimeout(300_000);
  const unique = randomUUID().slice(0, 6);
  const first = `Membre A ${unique}`;
  const second = `Membre B ${unique}`;
  const partner = `Partenaire ${unique}`;
  await signIn(page, request, 'ADMIN');

  await page.goto('/admin/board');
  await expect(page.getByRole('heading', { name: 'Bureau et partenaires' })).toBeVisible();
  await expect(page.locator('body')).toContainText('publiés immédiatement');

  // US1.2 : nom et fonction FR obligatoires, erreur sur le champ.
  await page.locator('#board-add-member').click();
  await page.locator('#member-save').click();
  await expect(page.locator('#member-name-error')).toBeVisible();
  await page.locator('#member-name').fill(first);
  await page.locator('#member-role-fr').fill('Président');
  await page.locator('#member-role-ar').fill('الرئيس');
  await page.locator('#member-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');

  // US1.1 : un second membre, sans fonction arabe.
  await page.locator('#board-add-member').click();
  await page.locator('#member-name').fill(second);
  await page.locator('#member-role-fr').fill('Trésorier');
  await page.locator('#member-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');

  await expect.poll(() => siteHtml(request, '/fr'), { timeout: 70_000 }).toContain(first);
  const ar = await siteHtml(request, '/ar');
  expect(ar).toContain(first);
  expect(ar).toContain('الرئيس');
  await verifyAccessibility(page, 'écran bureau et partenaires');
  await expectNoHorizontalScroll(page, 'écran bureau et partenaires');

  // US1.3 : le second membre monte ; le site suit.
  const row = page.locator('li', { hasText: second });
  await row.locator('[id$="-up"]').click();
  await expect(page.locator('#member-announcement')).toContainText('déplacé en position');
  await expect
    .poll(
      async () => {
        const html = await siteHtml(request, '/fr');
        return html.indexOf(second) < html.indexOf(first);
      },
      { timeout: 70_000 },
    )
    .toBe(true);

  // US1.4 : « Ancien » retire le membre du site mais le garde dans « Anciens membres ».
  await page.locator('li', { hasText: first }).locator('button[id^="member-"]').first().click();
  await page.locator('#member-status').click();
  await expect(page.locator('#board-former-toggle')).toContainText('Anciens membres (');
  await expect.poll(() => siteHtml(request, '/fr'), { timeout: 70_000 }).not.toContain(first);

  // US2 : un partenaire avec logo et lien.
  await section(page, 'partners');
  await page.locator('#board-add-partner').click();
  await page.locator('#partner-name').fill(partner);
  await page
    .locator('#partner-logo-file')
    .setInputFiles({ name: 'logo.jpg', mimeType: 'image/jpeg', buffer: await logo(page) });
  await expect(page.locator('#partner-logo-alt-fr')).toBeVisible({ timeout: 60_000 });
  await page.locator('#partner-link').fill('https://exemple.org/partenaire');
  await page.locator('#partner-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');
  await expect
    .poll(() => siteHtml(request, '/fr'), { timeout: 70_000 })
    .toContain('https://exemple.org/partenaire');
  expect(await siteHtml(request, '/fr')).toContain('noopener noreferrer');

  // US3 : un administrateur modifie le texte d'un public.
  await section(page, 'audiences');
  await page.locator('#audience-NGO').click();
  await page.locator('#audience-title-fr').fill(`ONG ${unique}`);
  await page.locator('#audience-title-ar').fill(`منظمات ${unique}`);
  await page.locator('#audience-save').click();
  await expect(page.locator('#board-message')).toContainText('enregistré');
  await expect.poll(() => siteHtml(request, '/fr'), { timeout: 70_000 }).toContain(`ONG ${unique}`);

  // US4 : suppression avec confirmation (nettoyage).
  await section(page, 'partners');
  await page.locator('li', { hasText: partner }).locator('button[id^="partner-"]').first().click();
  await activate(page, '#partner-delete');
  await expect(page.locator('#confirmation-delete-board')).toContainText(partner);
  await page.locator('#board-delete-confirm').click();
  await expect(page.locator('#board-message')).toContainText('supprimé');

  await section(page, 'board');
  await page.locator('#board-former-toggle').click();
  await page.locator('li', { hasText: first }).locator('button').first().click();
  await activate(page, '#member-delete');
  await page.locator('#board-delete-confirm').click();
  await expect(page.locator('#board-message')).toContainText('supprimé');
  await page.locator('li', { hasText: second }).locator('button[id^="member-"]').first().click();
  await activate(page, '#member-delete');
  await page.locator('#board-delete-confirm').click();
  await expect(page.locator('#board-message')).toContainText('supprimé');
});

test('un éditeur ne supprime rien et ne modifie pas les textes', async ({ page, request }) => {
  test.setTimeout(120_000);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/board');
  await expect(page.getByRole('heading', { name: 'Bureau et partenaires' })).toBeVisible();

  await section(page, 'audiences');
  await expect(page.locator('body')).toContainText('Seuls les administrateurs');
  await expect(page.locator('#audience-NGO')).toHaveCount(0);

  await section(page, 'board');
  await page.locator('#board-add-member').click();
  await expect(page.locator('#member-save')).toBeVisible();
  await expect(page.locator('#member-delete')).toHaveCount(0);
  await expectNoHorizontalScroll(page, 'formulaire de membre');
});
