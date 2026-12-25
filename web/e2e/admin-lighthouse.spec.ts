import { chromium, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanAccounts, resetCash, signIn } from './support';

/**
 * Lighthouse des écrans du backoffice qui exigent une session (constitution II, CLAUDE.md : « mobile 4G lente » ET
 * « desktop », LCP < 2,5 s, accessibilité ≥ 95). `npm run lighthouse` n'audite que le site public, sans session :
 * ici, Playwright ouvre la session (lien de connexion lu dans Mailpit), puis Lighthouse est lancé avec le cookie.
 *
 * Lancement : API et Mailpit démarrés, puis le backoffice **construit** servi comme en production (minifié et
 * compressé, HTTP/2 + TLS comme Caddy) : `npm run build && npm run serve:admin-dist` (4300 pour la session, 4443 en
 * HTTP/2 pour la mesure), enfin `npm run lighthouse:admin`. Le serveur
 * de développement d'Angular (`npm run start:admin`) n'est ni minifié ni compressé : ses mesures sont fausses.
 * Variables : `LH_SCREENS` (adresses séparées par des virgules), `LH_RUNS` (3 par défaut, médiane retenue),
 * `LH_DETAILS=1` (requêtes, travail du processeur, phases du LCP du passage médian).
 */
const SCREENS = (process.env['LH_SCREENS'] ?? '/cash,/cash/new?type=EXPENSE,/dues,/dues/pay,/dues/scale,/members,/actions,/forgot-password,/new-password,/account,/activity').split(',');

/** Même réglage que `lighthouserc.mobile.json` : RTT 150 ms, 1,6 Mb/s, processeur ralenti × 4. */
const MOBILE = [
  '--form-factor=mobile',
  '--throttling-method=simulate',
  '--throttling.rttMs=150',
  '--throttling.throughputKbps=1638.4',
  '--throttling.cpuSlowdownMultiplier=4',
  '--screenEmulation.mobile=true',
  '--screenEmulation.width=412',
  '--screenEmulation.height=823',
  '--screenEmulation.deviceScaleFactor=1.75',
];
const DESKTOP = ['--preset=desktop'];
/**
 * Origine mesurée : le serveur HTTP/2 + TLS de `serve-admin-dist.mjs`, comme Caddy en production (T061).
 * `LH_ORIGIN=http` mesure l'écoute HTTP/1.1 de la pile E2E (4300).
 */
const ORIGIN =
  process.env['LH_ORIGIN'] === 'http'
    ? undefined
    : (process.env['LH_ORIGIN'] ?? 'https://localhost:4443');
/** Passages par écran et par profil (`numberOfRuns` de `lighthouserc.*.json`) ; `LH_RUNS=1` pour un essai rapide. */
const RUNS = Number(process.env['LH_RUNS'] ?? 3);

/** PDF d'une page (texte seul) pour le justificatif de démonstration. */
const PDF_TEXT =
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] >>\nendobj\ntrailer\n<< /Size 4 /Root 1 0 R >>\n%%EOF\n';

type LighthouseResult = { finalDisplayedUrl?: string; audits: Record<string, any> };

test.afterAll(() => {
  resetCash();
  cleanAccounts();
});

/**
 * Caisse dans un état réaliste (deux comptes, une recette) : sans compte, l'écran mesuré serait l'écran vide
 * (« Aucun compte actif »), qui n'est pas celui du trésorier. Les comptes « E2E … » sont désactivés à la fin.
 */
async function seedCash(page: import('@playwright/test').Page): Promise<string> {
  const result = await page.evaluate(async ({ suffix, pdfText }) => {
    const xsrf = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1] ?? '');
    const post = async (url: string, body: unknown) => {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf },
        body: JSON.stringify(body),
      });
      return response.ok
        ? response.json()
        : Promise.reject(new Error(`${url} : ${response.status}`));
    };
    try {
      const cash = await post('/api/admin/cashbook/accounts', {
        name: `E2E Espèces ${suffix}`,
        type: 'CASH',
        openingBalance: 5000,
      });
      await post('/api/admin/cashbook/accounts', {
        name: `E2E Banque ${suffix}`,
        type: 'BANK',
        openingBalance: 20000,
      });
      const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
      await post('/api/admin/cashbook/transactions', {
        type: 'INCOME',
        date: yesterday,
        amount: 2000,
        accountId: cash.id,
        categoryId: '00000000-0000-7013-8000-000000000001',
        label: 'E2E Don (Lighthouse)',
      });
      const categories = (await (await fetch('/api/admin/cashbook/categories')).json()) as {
        id: string;
        direction: string;
      }[];
      const expenseCategory = categories.find((c) => c.direction === 'EXPENSE')!.id;
      // Dépense portant un justificatif PDF (SPEC 013.2) : le détail est l'écran mesuré, la visionneuse (et le
      // chunk pdf.js) ne doit pas peser tant qu'on ne l'ouvre pas.
      const form = new FormData();
      form.append('file', new Blob([pdfText], { type: 'application/pdf' }), 'facture.pdf');
      const upload = await fetch('/api/admin/cashbook/receipts', {
        method: 'POST',
        headers: { 'X-XSRF-TOKEN': xsrf },
        body: form,
      });
      if (!upload.ok) throw new Error(`receipts : ${upload.status}`);
      const receipt = (await upload.json()) as { id: string };
      const expense = await post('/api/admin/cashbook/transactions', {
        type: 'EXPENSE',
        date: yesterday,
        amount: 1500,
        accountId: cash.id,
        categoryId: expenseCategory,
        label: 'E2E Dépense (Lighthouse)',
        payee: 'Librairie [essai]',
        receiptId: receipt.id,
      });
      return { id: expense.id as string };
    } catch (error) {
      return { error: String(error) };
    }
  }, { suffix: String(Date.now()), pdfText: PDF_TEXT });
  expect(result.error, 'données de caisse pour Lighthouse').toBeUndefined();
  return `/cash/${result.id}`;
}

test('backoffice : Lighthouse de la caisse en mobile 4G lente et desktop', async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(1_800_000);
  await signIn(page, request, 'TREASURER');
  const detail = await seedCash(page);
  const screens = [...SCREENS, detail];
  const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
  const lighthouse = join(__dirname, '..', 'node_modules', 'lighthouse', 'cli', 'index.js');
  const out = mkdtempSync(join(tmpdir(), 'cjd-lh-'));
  const failures: string[] = [];
  // Le cookie de session passe par un fichier privé (dossier temporaire en 0700, fichier en 0600), pas par la ligne
  // de commande visible de `ps` ; il est supprimé avec le dossier, et la session est fermée par cleanAccounts().
  const headers = join(out, 'headers.json');
  writeFileSync(headers, JSON.stringify({ Cookie: cookie }), { mode: 0o600 });
  try {
    for (const [profile, flags] of [
      ['mobile', MOBILE],
      ['desktop', DESKTOP],
    ] as const) {
      for (const screen of screens) {
        // Comme `lighthouserc.*.json` : trois passages, on garde le passage médian (LCP), pas le meilleur.
        const runs: LighthouseResult[] = [];
        let refused = false;
        for (let run = 1; run <= RUNS; run++) {
          const report = join(out, `${profile}-${screen.replace(/\W+/g, '_')}-${run}.json`);
          execFileSync(
            process.execPath,
            [
              lighthouse,
              `${ORIGIN ?? baseURL}/admin${screen}`,
              ...flags,
              '--only-categories=performance,accessibility',
              `--extra-headers=${headers}`,
              // Certificat auto-signé du serveur local (voir serve-admin-dist.mjs).
              '--chrome-flags=--headless=new --no-sandbox --ignore-certificate-errors --allow-insecure-localhost',
              '--output=json',
              `--output-path=${report}`,
              '--quiet',
            ],
            { env: { ...process.env, CHROME_PATH: chromium.executablePath() }, stdio: 'inherit' },
          );
          const run_ = JSON.parse(readFileSync(report, 'utf8')) as LighthouseResult;
          if (run_.finalDisplayedUrl?.includes('/login')) {
            refused = true;
            break;
          }
          runs.push(run_);
        }
        if (refused) {
          failures.push(`${profile} ${screen} : session refusée, page de connexion auditée`);
          continue;
        }
        const lcpOf = (r: LighthouseResult) =>
          r.audits['largest-contentful-paint'].numericValue as number;
        runs.sort((a, b) => lcpOf(a) - lcpOf(b));
        const result: any = runs[Math.floor(runs.length / 2)];
        const lcp = result.audits['largest-contentful-paint'].numericValue as number;
        const a11y = result.categories.accessibility.score as number;
        if (process.env['LH_DETAILS']) {
          const items = (result.audits['network-requests']?.details?.items ?? []) as {
            url: string;
            transferSize: number;
            resourceSize: number;
            networkRequestTime: number;
            networkEndTime: number;
          }[];
          for (const i of items) {
            console.log(
              `  ${Math.round(i.networkRequestTime)}→${Math.round(i.networkEndTime)} ms, ${Math.round(i.transferSize / 1024)} ko : ${i.url.replace(/\?.*/, '')}`,
            );
          }
          for (const key of [
            'first-contentful-paint',
            'total-blocking-time',
            'bootup-time',
            'mainthread-work-breakdown',
          ]) {
            console.log(`  ${key} : ${result.audits[key]?.displayValue ?? '?'}`);
          }
          for (const key of ['bootup-time', 'mainthread-work-breakdown', 'long-tasks']) {
            const rows = (result.audits[key]?.details?.items ?? []) as Record<string, unknown>[];
            console.log(`  ${key} :`, JSON.stringify(rows.slice(0, 8)).slice(0, 900));
          }
          const lcpItem = result.audits['largest-contentful-paint-element']?.details?.items?.[0];
          console.log('  élément LCP :', JSON.stringify(lcpItem).slice(0, 400));
          const phases = result.audits['largest-contentful-paint-element']?.details?.items?.[1];
          console.log('  phases LCP :', JSON.stringify(phases?.items ?? phases).slice(0, 600));
        }
        console.log(
          `${profile} ${screen} : LCP ${Math.round(lcp)} ms (médiane de ${runs.map((r) => Math.round(lcpOf(r))).join(' / ')}), accessibilité ${Math.round(a11y * 100)}`,
        );
        if (lcp >= 2500)
          failures.push(`${profile} ${screen} : LCP ${Math.round(lcp)} ms (≥ 2 500)`);
        if (a11y < 0.95)
          failures.push(`${profile} ${screen} : accessibilité ${Math.round(a11y * 100)} (< 95)`);
      }
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
  expect(failures, failures.join('\n')).toEqual([]);
});
