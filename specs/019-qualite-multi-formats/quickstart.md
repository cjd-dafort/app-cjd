# Quickstart — validation de la spec 019

## Prérequis
```bash
docker compose -f infra/compose.dev.yml up -d
cd api && CJD_COOKIE_SECURE=false ./mvnw spring-boot:run      # terminal 2
cd web && npm run start:admin                                   # terminal 3 (4300)
cd web && npm run start:site                                    # terminal 4 (4200)
cd web && npx playwright install chromium                       # une fois
```

## Scénarios

| Spec | Commande | Résultat attendu |
|---|---|---|
| US1 (deux formats) | `cd web && npm run e2e` | Rapport par projet `mobile` et `desktop`, parcours de navigation (016) exécutés et verts |
| US1.2 (attribution) | casser volontairement une classe `lg:` puis `npm run e2e` | l'échec porte le nom du projet concerné |
| US2 (largeurs) | `npx playwright test widths` | 6 largeurs × écrans, 0 débordement ; sinon message « écran @ largeur » |
| US3 (site public) | `npx playwright test site` | `/fr` et `/ar` dans les deux formats, `dir` correct, axe sans violation |
| US4 (Lighthouse) | `npm run build && npm run lighthouse` | rapports mobile et desktop, seuils tenus ; sinon sortie ≠ 0 |
| FR-007 (pile absente) | arrêter l'API puis `npm run e2e` | échec immédiat avec la liste des commandes |
| CI | ouvrir une PR | jobs `e2e` et `lighthouse` verts, rapports en artefacts |

Avant de déclarer fini : `npm run build && npm test` toujours verts.
