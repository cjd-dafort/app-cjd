import { Page, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { SITE_URL, cleanAccounts, signIn } from './support';

/**
 * Captures de la SPEC 015 (T065), à 390 et 1440 px : écrans sans planche (validation du bureau) et écrans à comparer
 * aux planches BO-Rapports et Site-Transparence. Lancées à la demande seulement, après `node scripts/seed-demo.mjs` :
 * `CAPTURES=1 npx playwright test e2e/captures-015.spec.ts --project=desktop`, puis conversion en WebP (qualité 72) pour alléger le dépôt.
 */
test.skip(!process.env['CAPTURES'], 'captures à la demande (CAPTURES=1)');

const OUT = '../specs/015-rapports-transparence/captures';
const today = new Date();
const YEAR = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;

test.afterAll(() => cleanAccounts());

async function shoot(page: Page, name: string, url: string, ready: string): Promise<void> {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width < 1024 ? 844 : 900 });
    await page.goto(url);
    await page.locator(ready).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: true });
  }
}

test('captures des écrans de la SPEC 015', async ({ browser }) => {
  test.setTimeout(300_000);
  mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ locale: 'fr-FR', baseURL: test.info().project.use.baseURL });
  await context.addInitScript(() => {
    window.print = () => undefined;
  });
  const page = await context.newPage();
  await signIn(page, context.request, 'ADMIN');

  const grants = await page.evaluate(async () => (await fetch('/api/admin/grants')).json());
  const grant = grants.find((g: { funder: string }) => g.funder.startsWith('[DÉMO]')) ?? grants[0];
  const report = await page.evaluate(
    async (id: string) => (await fetch(`/api/admin/grants/${id}/report`)).json(),
    grant.id,
  );
  const transactionId = report.transactions[0]?.id;

  await shoot(page, 'bo-rapports', '/admin/reports', 'h1');
  await shoot(page, 'bo-subvention-formulaire', '/admin/reports/grants/new', '#grant-funder');
  await shoot(page, 'bo-subvention-modification', `/admin/reports/grants/${grant.id}/edit`, '#grant-funder');
  await shoot(page, 'bo-subvention-rapport', `/admin/reports/grants/${grant.id}`, 'h1');
  await shoot(page, 'bo-subvention-impression', `/admin/reports/grants/${grant.id}/print`, 'h1');
  await shoot(page, 'bo-cotisations-impression', `/admin/reports/dues/print?year=${YEAR}`, 'h1');
  await shoot(page, 'bo-bilan-ag-impression', `/admin/reports/print/annual?year=${YEAR}`, 'h1');
  await shoot(page, 'bo-synthese-editeur', `/admin/reports/transparency/${YEAR - 1}`, '#transparency-name-warning');
  if (transactionId) {
    await shoot(page, 'bo-operation-rattachement', `/admin/cash/${transactionId}`, '#allocation-grant');
  }
  await shoot(page, 'site-transparence-section', `${SITE_URL}/fr#transparency`, '#transparency');
  await shoot(page, 'site-transparence-page', `${SITE_URL}/fr/transparence`, '#transparency-title');
});
