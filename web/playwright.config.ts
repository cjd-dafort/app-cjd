import { defineConfig } from '@playwright/test';

/**
 * Parcours E2E du backoffice (un par user story P1). Ils s'exécutent contre la pile de développement déjà lancée :
 * PostgreSQL + Mailpit (`docker compose -f infra/compose.dev.yml up -d`), l'API (`./mvnw spring-boot:run` avec
 * `CJD_COOKIE_SECURE=false`) et le backoffice (`npm run start:admin`). Voir `web/README.md`.
 *
 * Variables : E2E_BASE_URL (backoffice, défaut http://localhost:4300), E2E_MAILPIT_URL (défaut
 * http://localhost:8025), E2E_PSQL (commande psql vers la base de développement, voir `e2e/support.ts`).
 */
export default defineConfig({
  testDir: './e2e',
  // Une seule base partagée : les parcours ne tournent pas en parallèle.
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  defer: [['list']],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4300',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  projects: [
    // Mobile et desktop à égalité (constitution II) : mobile 390 px tactile (desktop → 1440 px, spec 019).
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
});
