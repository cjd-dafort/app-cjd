# Validation

1. `cd api && ./mvnw verify` ; `cd web && npm run build && npm test`.
2. Pile lancée : `npx playwright test e2e/members.spec.ts e2e/dues.spec.ts`.
3. À la main : « Plus » → Membres ; ajouter, chercher par téléphone, ouvrir la fiche, « Encaisser » ; en
   administrateur, « Exporter ».
