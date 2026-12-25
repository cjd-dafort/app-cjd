# Quickstart

`cd api && ./mvnw verify` · `cd web && npm run build && npm test` · pile de dev puis
`cd web && npx playwright test e2e/operation-detail.spec.ts e2e/cash.spec.ts e2e/receipt-viewer.spec.ts`.

À la main : saisir une dépense (trésorier), la modifier, vérifier l'historique « montant … → … » ; la valider
(administrateur), l'annuler avec un motif, vérifier la contre-opération et l'original barré.
