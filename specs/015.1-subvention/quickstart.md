# Validation

1. `cd api && ./mvnw verify` ; `cd web && npm run build && npm test`.
2. Pile lancée avec les données de démonstration : `cd web && npx playwright test e2e/grants.spec.ts e2e/reports.spec.ts`.
3. À la main, à 390 puis 1440 px, comme trésorier :
   - Rapports → « Ajouter » : choisir un partenaire, saisir l'objet FR et AR, 500 000 MRU, une période, une convention PDF ; la fiche s'ouvre, statut « Accordée ».
   - « Rattacher » : cocher une recette de 250 000 et une dépense de 80 000 ; la fiche affiche reste 170 000 et 32 %.
   - Rattacher des dépenses au-delà du reçu : l'avertissement donne le montant exact.
   - « Rapport PDF » et « Excel » : mêmes montants et mêmes numéros J-01, J-02 que la fiche ; objet arabe lisible.
   - « Modifier » → « Clôturée » : « Rattacher » disparaît ; la subvention quitte la liste par défaut.
4. Journal d'activité : création, rattachements, changement de statut et deux exports. Comme éditeur : accès refusé.

Règles et formats : [data-model.md](data-model.md), [contracts/grants-api.md](contracts/grants-api.md).
