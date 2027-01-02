# Quickstart: Données réelles du club en recette

## Vérifier en local, avec des classeurs fictifs

1. `cd api && ./mvnw verify`
2. `cd web && npm run build && npm test && npx playwright test e2e/import-dates.spec.ts e2e/cash.spec.ts e2e/closing.spec.ts`
3. `npx bats infra/tests/import-staging.bats infra/tests/deploy-staging.bats`

## Essayer les vrais classeurs en local

Base locale vide, `CJD_DEMO_LOCATIONS=classpath:db/demo/site`, puis `import-club-data` sans `--apply` : lire les anomalies,
compléter `data/decisions.csv`, recommencer jusqu'au code 0, puis ajouter `--apply`. Comparer les totaux à `data/CONTROLE.md`.

## Charger la recette (développeur, après confirmation)

1. L'accès chiffré est en service et le port 9091 n'est plus joignable de l'extérieur.
2. `STAGING_DEMO_LOCATIONS=classpath:db/demo/site` dans `.env.staging`, puis remise à zéro.
3. Copier le dossier par `scp`, lancer `import-staging.sh` à blanc, puis avec `--apply`.
4. Vérifier : totaux sans écart, aucun `[DÉMO]` au registre ni en caisse, dossier des classeurs supprimé du serveur.
5. Le trésorier compare le solde Masrvi, puis complète les dates depuis le filtre « Date à confirmer » et joint
   les justificatifs.
