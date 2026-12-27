# Validation — SPEC 033

1. `docker compose -f infra/compose.dev.yml up -d`, puis `CJD_DEMO_MODE=true ./mvnw spring-boot:run` dans `api/`,
   `npm run start:admin` et `npm run start:site` dans `web/`.
2. À 1440 px, `/board` : parcourir les scénarios de [spec.md](spec.md), planche par planche ; à 390 px, rien n'a changé
   hormis les années dans la liste des anciens.
3. `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ;
   `npx playwright test e2e/board.spec.ts e2e/board-member.spec.ts e2e/partner.spec.ts e2e/navigation.spec.ts`.
