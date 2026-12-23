import { defineConfig } from '@playwright/test';

const SITE_URL = process.env['E2E_SITE_URL'] ?? 'http://localhost:4200';

/**
 * Parcours E2E du backoffice (un par user story P1). Ils s'exécutent contre la pile de développement déjà lancée :
 * PostgreSQL + Mailpit (`docker compose -f infra/compose.dev.yml up -d`), l'API (`./mvnw spring-boot:run` avec
 * `CJD_COOKIE_SECURE=false`) et le backoffice (`npm run start:admin`). Voir `web/README.md`.
 *
 * Variables : E2E_BASE_URL (backoffice, défaut http://localhost:4300), E2E_MAILPIT_URL (défaut
 * http://localhost:8025), E2E_SITE_URL (site public, défaut http://localhost:4200), E2E_PSQL (commande psql vers la base de développement, voir `e2e/support.ts`).
 */
export default defineConfig({
  testDir: './e2e',
  // Une seule base partagée : les parcours ne tournent pas en parallèle.
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4300',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  globalSetup: './e2e/global-setup.ts',
  projects: [
    // Mobile et desktop à égalité (constitution II) : les parcours du backoffice tournent dans les deux formats.
    {
      name: 'mobile',
      testIgnore: /(site|widths|admin-lighthouse)\.spec\.ts/,
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'desktop',
      testIgnore: /(site|widths|admin-lighthouse)\.spec\.ts/,
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
    // Site public (SSR) : mêmes formats, autre adresse de base.
    {
      name: 'site-mobile',
      testMatch: /site\.spec\.ts/,
      use: {
        browserName: 'chromium',
        baseURL: SITE_URL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'site-desktop',
      testMatch: /site\.spec\.ts/,
      use: { browserName: 'chromium', baseURL: SITE_URL, viewport: { width: 1440, height: 900 } },
    },
    // Lighthouse du backoffice (connexion requise) : lancé à part, `npm run lighthouse:admin`.
    {
      name: 'admin-lighthouse',
      testMatch: /admin-lighthouse\.spec\.ts/,
      use: { browserName: 'chromium' },
    },
    // Balayage NFR-07 : un seul projet, le test fait varier lui-même la largeur.
    {
      name: 'widths',
      testMatch: /widths\.spec\.ts/,
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
  ],
});
