# Quickstart — SPEC 015.3

Prérequis : pile de développement et données de démonstration.

1. `cd api && ./mvnw verify` puis `cd web && npm run build && npm test`.
2. `cd web && npx playwright test e2e/reports-lists.spec.ts e2e/reports.spec.ts e2e/dues-cancel.spec.ts`.
3. À la main, à 1440 px : `/admin/reports?view=categories`, `?view=grants`, `?view=accounts` ; ouvrir une ligne,
   exporter en Excel et PDF, vérifier la trace au journal d'activité.
4. À 390 px : `/admin/reports` montre les trois sections, sans défilement horizontal.
