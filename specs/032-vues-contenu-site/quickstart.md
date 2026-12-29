# Quickstart

`docker compose -f infra/compose.dev.yml up -d`, puis `cd api && ./mvnw spring-boot:run` (données de démonstration avec
`CJD_DEMO_MODE=true`) et `cd web && npm run start:admin`.

Vérifier en 1440 px et 390 px : `/home-page`, `/findings`, `/actions`, `/actions/{id}/history`, `/news`, recadrages.

Tests : `./mvnw verify` ; `npm run build && npm test` ; `npx playwright test e2e/<parcours>.spec.ts`.
