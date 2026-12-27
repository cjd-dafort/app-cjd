# Vérifier le lot

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run
cd web && npm run start:admin   # http://localhost:4300
```

1. 1440 px : réduire le menu, changer de page, recharger ; à 1280 px il est réduit d'office.
2. Tableau de bord : valider les dépenses, la tâche disparaît ; chercher un membre sans accents ; « Échap ».
3. Journal : changer un rôle, ouvrir la ligne (« Avant », « Après »), cocher des lignes, exporter en Excel.
4. 390 px : les trois écrans sont inchangés.

Automatique : `cd api && ./mvnw verify` ; `cd web && npm run build && npm test` ;
`npx playwright test e2e/navigation.spec.ts e2e/dashboard.spec.ts e2e/activity-log.spec.ts` (noms à confirmer).
