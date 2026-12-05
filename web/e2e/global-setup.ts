import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * Contrôle de la pile avant les parcours (spec 019, FR-007) : mieux vaut un message clair qu'une série d'échecs
 * obscurs quand un port est pris par un autre projet ou qu'un service n'est pas lancé.
 */
const SERVICES = [
  {
    name: 'API',
    url: `${process.env['E2E_API_URL'] ?? 'http://localhost:8080'}/api/public/settings`,
    start: 'cd api && CJD_COOKIE_SECURE=false ./mvnw spring-boot:run',
  },
  {
    name: 'backoffice (4300)',
    url: `${process.env['E2E_BASE_URL'] ?? 'http://localhost:4300'}/admin/`,
    start: 'cd web && npm run start:admin',
  },
  {
    name: 'site public (4200)',
    url: `${process.env['E2E_SITE_URL'] ?? 'http://localhost:4200'}/fr`,
    start: 'cd web && npm run start:site',
  },
  {
    name: 'Mailpit (8025)',
    url: `${process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025'}/api/v1/info`,
    start: 'docker compose -f infra/compose.dev.yml up -d',
  },
];

export default async function globalSetup(): Promise<void> {
  // SPEC 012 : la page de maintenance est un fichier généré ; le job e2e de la CI ne lance pas « npm run build ».
  execFileSync(process.execPath, ['scripts/build-maintenance.mjs'], { cwd: join(__dirname, '..') });
  // SPEC 012 : contre la pile de production de test, pas de serveurs de développement à contrôler.
  if (process.env['E2E_STACK'] === 'production') return;

  const missing: string[] = [];
  for (const service of SERVICES) {
    try {
      const response = await fetch(service.url, { signal: AbortSignal.timeout(5000) });
      if (response.status >= 500) missing.push(`${service.name} répond ${response.status}`);
    } catch {
      missing.push(`${service.name} injoignable (${service.url})`);
    }
  }
  if (missing.length > 0) {
    const commands = SERVICES.map((service) => `  - ${service.name} : ${service.start}`).join('\n');
    throw new Error(
      `La pile de développement n'est pas prête :\n  - ${missing.join('\n  - ')}\n\nÀ lancer (voir web/README.md) :\n${commands}\n` +
        `Un port déjà pris par un autre projet (5432, 8080) est la cause la plus fréquente.`,
    );
  }
}
