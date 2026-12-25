import { expect, test } from '@playwright/test';
import { cleanAccounts, resetCash, signIn } from './support';

/** Polices de la maquette dans le backoffice (docs/design/jetons.md), en format mobile ET desktop. */
test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

test('le backoffice affiche les polices de la maquette, servies par le club', async ({
  page,
  request,
}) => {
  const fonts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fonts.push(r.url());
  });
  await signIn(page, request, 'TREASURER');
  // Sur une base neuve, la caisse n'a aucun compte et ne montre pas les boutons de saisie mesurés plus bas.
  const created = await page.evaluate(async () => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const response = await fetch('/api/admin/cashbook/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
      body: JSON.stringify({ name: `E2E Polices ${Date.now()}`, type: 'CASH', openingBalance: 0 }),
    });
    return response.status;
  });
  expect(created).toBe(201);
  await page.goto('/admin/cash');
  const title = page.getByRole('heading', { name: 'Caisse', level: 1 });
  await expect(title).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family.replaceAll('"', '')),
      ),
    )
    .toEqual(expect.arrayContaining(['Bricolage Grotesque', 'Readex Pro']));
  await expect(title).toHaveCSS('font-family', /^"?Bricolage Grotesque/);

  expect(fonts.length).toBeGreaterThan(0);
  const origin = new URL(page.url()).origin;
  expect(fonts.filter((url) => !url.startsWith(`${origin}/admin/`))).toEqual([]);
  // Aucun texte arabe sur cet écran : le sous-ensemble arabe n'est pas téléchargé.
  expect(fonts.filter((url) => url.includes('arabic'))).toEqual([]);

  // Dès qu'un texte arabe s'affiche, son sous-ensemble arrive.
  await page.evaluate(() => {
    const text = document.createElement('p');
    text.lang = 'ar';
    text.textContent = 'نادي الشباب';
    document.querySelector('main')!.append(text);
  });
  await expect.poll(() => fonts.some((url) => url.includes('readex-pro-arabic-400'))).toBe(true);

  // Trois boutons de saisie rapide : le texte garde une marge dans son bouton, même à 320 px (agrandissement).
  if (test.info().project.name === 'mobile') {
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(page.locator('#quick-transfer')).toBeVisible();
    const margins = await page.evaluate(() =>
      ['quick-income', 'quick-expense', 'quick-transfer'].map((id) => {
        const button = document.getElementById(id)!;
        const range = document.createRange();
        range.selectNodeContents(button);
        return button.getBoundingClientRect().right - range.getBoundingClientRect().right;
      }),
    );
    for (const margin of margins) expect(margin).toBeGreaterThanOrEqual(6);
  }
});
