# Contrat — portes qualité

## Commandes (depuis `web/`)

| Commande | Effet | Code de sortie ≠ 0 si |
|---|---|---|
| `npm run e2e` | Tous les parcours, projets `mobile` et `desktop`, + `site-*` et `widths` | un test échoue, ou pile absente (message listant les commandes à lancer) |
| `npm run lighthouse` | Mesure `/fr`, `/ar`, `/admin/connexion` en profils mobile puis desktop (3 exécutions, médiane) | un seuil n'est pas tenu |

## Seuils (versionnés dans `lighthouserc.*.json`)

| Critère | Seuil | Source |
|---|---|---|
| LCP (affichage principal) | ≤ 2 500 ms | NFR-01 |
| Poids au premier chargement (page d'accueil) | ≤ 1 Mo | NFR-02 |
| Accessibilité | ≥ 0,95 | NFR-03 |
| Performance / SEO (site) | ≥ 0,9 / ≥ 0,95 | spec technique §13 |
| Défilement horizontal | `scrollWidth ≤ innerWidth` à 360, 390, 768, 1024, 1440, 1920 | NFR-07 |

## Variables d'environnement
`E2E_BASE_URL` (admin, 4300), `E2E_SITE_URL` (site, 4200), `E2E_MAILPIT_URL`, `E2E_PSQL` (existantes) ; aucun secret.
