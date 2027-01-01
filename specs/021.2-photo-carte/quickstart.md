# Vérifier (021.2)

`cd api && ./mvnw verify` · `cd web && npm run build && npm test` · `npx playwright test e2e/card-photo.spec.ts e2e/cards.spec.ts`
À la main : « Membres › Cartes », ajouter une photo, recadrer, retirer puis « Annuler » ; le code ne change pas.
