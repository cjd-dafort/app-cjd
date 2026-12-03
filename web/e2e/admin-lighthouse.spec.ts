import { chromium, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanAccounts, signIn } from './support';

/**
 * Lighthouse des écrans du backoffice qui exigent une session (constitution II, CLAUDE.md : « mobile 4G lente » ET
 * « desktop », LCP < 2,5 s, accessibilité ≥ 95). `npm run lighthouse` n'audite que le site public, sans session :
 * ici, Playwright ouvre la session (lien de connexion lu dans Mailpit), puis Lighthouse est lancé avec le cookie.
 *
 * Lancement : API et Mailpit démarrés, puis le backoffice **construit** servi comme en production (minifié et
 * compressé) : `npm run build && npm run serve:admin-dist` (port 4300), enfin `npm run lighthouse:admin`. Le serveur
 * de développement d'Angular (`npm run start:admin`) n'est ni minifié ni compressé : ses mesures sont fausses.
 * Variables : `LH_SCREENS` (adresses séparées par des virgules), `LH_DETAILS=1` (requêtes, phases du LCP).
 */
const SCREENS = (process.env['LH_SCREENS'] ?? '/cash,/cash/new?type=EXPENSE').split(',');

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

test.afterAll(() => cleanAccounts());

test('backoffice : Lighthouse de la caisse en mobile 4G lente et desktop', async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(600_000);
  await signIn(page, request, 'TREASURER');
  const cookie = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
  const lighthouse = join(__dirname, '..', 'node_modules', 'lighthouse', 'cli', 'index.js');
  const out = mkdtempSync(join(tmpdir(), 'cjd-lh-'));
  const failures: string[] = [];
  try {
    for (const [profile, flags] of [
      ['mobile', MOBILE],
      ['desktop', DESKTOP],
    ] as const) {
      for (const screen of SCREENS) {
        const report = join(out, `${profile}-${screen.replace(/\W+/g, '_')}.json`);
        execFileSync(
          process.execPath,
          [
            lighthouse,
            `${baseURL}/admin${screen}`,
            ...flags,
            '--only-categories=performance,accessibility',
            `--extra-headers=${JSON.stringify({ Cookie: cookie })}`,
            '--chrome-flags=--headless=new --no-sandbox',
            '--output=json',
            `--output-path=${report}`,
            '--quiet',
          ],
          { env: { ...process.env, CHROME_PATH: chromium.executablePath() }, stdio: 'inherit' },
        );
        const result = JSON.parse(readFileSync(report, 'utf8'));
        if (result.finalDisplayedUrl?.includes('/login')) {
          failures.push(`${profile} ${screen} : session refusée, page de connexion auditée`);
          continue;
        }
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
          const lcpItem = result.audits['largest-contentful-paint-element']?.details?.items?.[0];
          console.log('  élément LCP :', JSON.stringify(lcpItem).slice(0, 400));
          const phases = result.audits['largest-contentful-paint-element']?.details?.items?.[1];
          console.log('  phases LCP :', JSON.stringify(phases?.items ?? phases).slice(0, 600));
        }
        console.log(
          `${profile} ${screen} : LCP ${Math.round(lcp)} ms, accessibilité ${Math.round(a11y * 100)}`,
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
