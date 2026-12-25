# Validation

1. `cd api && ./mvnw verify` ; `cd web && npm run build && npm test`.
2. Pile lancée : `npx playwright test e2e/dues-reminder.spec.ts e2e/dues.spec.ts`.
3. À la main : Cotisations → « Relancer » ; changer de langue, modifier, « Ouvrir WhatsApp » ; vérifier la date sur la
   fiche et la ligne du journal. Sur ordinateur, cocher trois membres et « Passer au suivant ».
