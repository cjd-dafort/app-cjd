# Quickstart: valider le modèle de liste

## Préparer

```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_DEMO_MODE=true ./mvnw spring-boot:run
cd web && npm run start:admin     # http://localhost:4300/admin/
```

## Tests

```bash
cd api && ./mvnw verify
cd web && npm run build && npm test
cd web && npx playwright test e2e/cash.spec.ts
cd web && npx playwright test e2e/operation-detail.spec.ts
cd web && npx playwright test e2e/widths.spec.ts
```

## Contrôle à la main (Caisse)

| # | Geste | Attendu |
|---|---|---|
| 1 | Fenêtre 1366 × 768, trésorier | La page ne défile pas ; pied « 1 à n sur N » |
| 2 | Chercher un libellé en majuscules, sans accents | Ligne trouvée ; nombres des onglets mis à jour |
| 3 | Trier par montant, aller à la dernière page | Ordre continu d'une page à l'autre |
| 4 | Ouvrir la dernière ligne d'une page, « Ligne suivante » | La page suivante s'affiche, fiche et ligne concordent |
| 5 | Échap | Fiche fermée, focus sur la ligne |
| 6 | Administrateur : cocher des dépenses, « Valider » | Confirmation avec nombre et total ; ses propres dépenses sont écartées |
| 7 | Filtrer, exporter en Excel puis en PDF | Mêmes lignes ; libellés arabes lisibles ; deux lignes au journal |
| 8 | 390 px | Cartes et CSV comme avant |

SC-002 est contrôlé par un test d'intégration avec 5 000 opérations. Contrats : [API](contracts/cashbook-list-api.md),
[composant](contracts/data-list-ui.md).
