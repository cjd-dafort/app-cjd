# Quickstart

`docker compose -f infra/compose.dev.yml up -d`, API en mode démonstration, `npm run start:admin`.

- `cd api && ./mvnw verify -Dtest='Card*Tests'`
- `cd web && npm test && npx playwright test e2e/cards-revoke.spec.ts e2e/cards-generate.spec.ts e2e/cards-deliver.spec.ts`
- À la main, à 390 et 1440 px : les quatre états, révoquer avec précision, scanner le code (« Carte révoquée »),
  générer puis « Annuler ».
