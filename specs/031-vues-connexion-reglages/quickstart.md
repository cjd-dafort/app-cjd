# Quickstart

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run
cd web && npm run start:admin     # http://localhost:4300/admin/
```

```bash
cd api && ./mvnw verify
cd web && npm run build && npm test
cd web && npx playwright test e2e/magic-link.spec.ts e2e/forgot-password.spec.ts e2e/account.spec.ts e2e/users.spec.ts e2e/settings.spec.ts
```

À la main, en 1440 × 900 puis 390 px : les scénarios US1 à US6 de [spec.md](spec.md), planche à côté.
