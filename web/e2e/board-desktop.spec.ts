import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  SITE_URL,
  cleanAccounts,
  expectNoHorizontalScroll,
  resetMembers,
  signIn,
  verifyAccessibility,
} from './support';

/**
 * SPEC 033 — bureau, partenaires et textes sur ordinateur : liste commune, fiche à droite, ordre, « Ancien » groupé,
 * recadrage et annulation. Le format téléphone est couvert par `board.spec.ts`, `board-member.spec.ts` et
 * `partner.spec.ts`.
 */
test.beforeEach(() =>
  test.skip(test.info().project.name !== 'desktop', 'écran ordinateur uniquement'),
);
test.afterAll(() => {
  cleanAccounts();
  resetMembers();
});

const unique = () => randomUUID().slice(0, 6);
const siteHtml = async (request: APIRequestContext) => (await request.get(`${SITE_URL}/fr`)).text();

async function image(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1654a6';
    context.fillRect(0, 0, 900, 600);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

const row = (page: Page, name: string) => page.locator('tr[data-row]', { hasText: name });
const toast = (page: Page, text: string) => page.getByText(text).first();

async function addMember(page: Page, name: string) {
  await page.locator('#board-add-member').click();
  // La fiche précédente laisse la place à la nouvelle : attendre celle-ci avant de saisir.
  await expect(page.locator('#list-detail-title')).toHaveText('Nouveau membre');
  await page.locator('#sheet-name').fill(name);
  await page.locator('#sheet-role-fr').fill('Fonction d’essai');
  await page.locator('#sheet-save').click();
  await expect(page.locator('#sheet-delete')).toBeVisible();
}

test('un administrateur gère le bureau depuis la liste et la fiche', async ({ page, request }) => {
  test.setTimeout(400_000);
  const first = `E2E Membre A ${unique()}`;
  const second = `E2E Membre B ${unique()}`;
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/board');
  await expect(page.getByRole('heading', { name: 'Bureau et partenaires' })).toBeVisible();

  await addMember(page, first);
  await addMember(page, second);
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).toContain(second);
  await verifyAccessibility(page, 'bureau sur ordinateur, fiche ouverte');
  await expectNoHorizontalScroll(page, 'bureau sur ordinateur');

  // Portrait et recadrage : envoyés au site à « Enregistrer » seulement.
  await page.locator('#member-photo').setInputFiles({
    name: 'portrait.jpg',
    mimeType: 'image/jpeg',
    buffer: await image(page),
  });
  await page.locator('#member-crop').click({ timeout: 60_000 });
  await expect(page.getByTestId('round-frame')).toBeVisible();
  await expect(page.locator('#preview-section')).toContainText(second);
  await verifyAccessibility(page, 'recadrage d’un portrait');
  // « Taille réelle » reste dans sa colonne, au plus étroit comme au format de référence.
  const scroll = page.getByRole('dialog').locator('div.overflow-auto');
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => scroll.evaluate((e) => e.scrollWidth - e.clientWidth), {
        message: `recadrage à ${width} px`,
      })
      .toBe(0);
  }
  // Un cadrage pas encore appliqué est protégé : le menu pose la question devant la page de recadrage.
  await page.getByRole('button', { name: 'Agrandir' }).click();
  await page.getByRole('link', { name: 'Tableau de bord' }).click();
  await page.locator('#leave-stay').click();
  await expect(page).toHaveURL(/\/admin\/board/);
  await page.getByRole('button', { name: 'Utiliser ce cadrage' }).click();
  await expect(toast(page, 'Cadrage prêt')).toBeVisible();
  await page.locator('#sheet-save').click();
  await expect(toast(page, 'Enregistré et visible sur le site')).toBeVisible();

  // Ordre : les flèches de la poignée.
  await page.getByRole('button', { name: 'Fermer le détail' }).click();
  // La liste reprend sa largeur avant que la poignée reçoive la touche.
  await expect(page.locator('#sheet-save')).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Fonction en arabe' })).toBeVisible();
  await page
    .locator('tr[data-row]', { hasText: second })
    .locator('button[id^="move-"]')
    .press('ArrowUp');
  await expect(toast(page, 'Ordre mis à jour sur le site')).toBeVisible();
  await expect
    .poll(async () => {
      const names = await page.locator('tr[data-row] button[id^="row-"]').allInnerTexts();
      return names.findIndex((n) => n.includes(second)) < names.findIndex((n) => n.includes(first));
    })
    .toBe(true);

  // « Passer en « Ancien » » groupé, puis les années au bureau.
  for (const name of [first, second]) {
    await page.getByRole('checkbox', { name: `Sélectionner ${name}` }).check();
  }
  await page.getByRole('button', { name: 'Passer en « Ancien »' }).click();
  await expect(toast(page, 'Passés en « Ancien »')).toBeVisible();
  await expect(row(page, first)).toHaveCount(0);
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).not.toContain(first);
  await page.locator('#list-tab-FORMER').click();
  await row(page, first).locator('button[id^="row-"]').click();
  await page.locator('#sheet-years').fill('2023-2025');
  await page.locator('#sheet-save').click();
  await expect(toast(page, 'Enregistré et visible sur le site')).toBeVisible();
  await expect(row(page, first)).toContainText('2023-2025');

  // Une adresse du téléphone mène à la fiche.
  const id = await row(page, second).getAttribute('data-row');
  await page.goto(`/admin/board/members/${id}`);
  await expect(page.locator('#list-detail-title')).toHaveText(second);
  await expect(page).toHaveURL(/\/admin\/board\?member=/);

  for (const name of [first, second]) {
    await row(page, name).locator('button[id^="row-"]').click();
    await page.locator('#sheet-delete').click();
    await expect(page.getByRole('alertdialog')).toContainText(name);
    await page.locator('#sheet-delete-confirm').click();
    await expect(row(page, name)).toHaveCount(0);
  }
});

test('un administrateur gère un partenaire et un texte', async ({ page, request }) => {
  test.setTimeout(300_000);
  const name = `E2E Partenaire ${unique()}`;
  const link = `https://exemple.org/${unique()}`;
  await signIn(page, request, 'ADMIN');
  await page.goto('/admin/board#partners');

  await page.locator('#board-add-partner').click();
  await page.locator('#sheet-name').fill(name);
  await page.locator('#sheet-link').fill(link);
  await page.locator('#partner-logo').setInputFiles({
    name: 'logo.jpg',
    mimeType: 'image/jpeg',
    buffer: await image(page),
  });
  await expect(page.getByAltText('Logo du partenaire')).toBeVisible({ timeout: 60_000 });
  await page.locator('#sheet-save').click();
  await expect(toast(page, 'Ajouté et visible sur le site')).toBeVisible();
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).toContain(link);
  await verifyAccessibility(page, 'partenaires sur ordinateur, fiche ouverte');
  await expectNoHorizontalScroll(page, 'partenaires sur ordinateur');

  // Masqué, puis « Annuler » : il revient.
  await page.locator('label', { has: page.locator('#partner-visible') }).click();
  await page.locator('#sheet-save').click();
  await expect(row(page, name)).toContainText('Masqué');
  await page.getByRole('button', { name: 'Annuler' }).last().click();
  await expect(row(page, name)).toContainText('Visible');

  // La fiche est restée ouverte.
  await page.locator('#sheet-delete').click();
  await page.locator('#sheet-delete-confirm').click();
  await expect(row(page, name)).toHaveCount(0);

  await page.locator('#rubric-audiences').click();
  await page.locator('#row-NGO').click();
  const title = `ONG ${unique()}`;
  await page.locator('#sheet-titleFr').fill(title);
  await page.locator('#sheet-save').click();
  await expect(toast(page, 'Enregistré et visible sur le site')).toBeVisible();
  await expect.poll(() => siteHtml(request), { timeout: 70_000 }).toContain(title);
  await verifyAccessibility(page, 'textes « Devenir partenaire » sur ordinateur');
});

test('un éditeur ne supprime rien et lit les textes', async ({ page, request }) => {
  test.setTimeout(120_000);
  await signIn(page, request, 'EDITOR');
  await page.goto('/admin/board');
  await page.locator('#board-add-member').click();
  await expect(page.locator('#sheet-save')).toBeVisible();
  await expect(page.locator('#sheet-registry')).toHaveCount(0);
  await expect(page.locator('#sheet-delete')).toHaveCount(0);
  await page.locator('#sheet-cancel').click();

  await page.locator('#rubric-audiences').click();
  await page.locator('#row-NGO').click();
  await expect(page.locator('#sheet-titleFr')).toHaveAttribute('readonly', '');
  await expect(page.locator('#sheet-save')).toHaveCount(0);
});
