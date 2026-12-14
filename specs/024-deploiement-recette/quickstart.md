# Quickstart: valider la recette

## Prérequis (une fois, voir `docs/exploitation/recette.md`)

1. DNS `recette.<domaine>` → VPS ; `docker network create cjd-recette-edge`.
2. `infra/.env.recette` rempli depuis `.env.recette.example` ; `RECETTE_AUTH_HASH` = `caddy hash-password`.
3. Utilisateur `cjd-recette` et clé restreinte ; secrets de l'environnement GitHub `recette`.
4. Une version `X.Y.Z` de production contenant le bloc Caddy de recette est en service.

## Tests automatisés (CI)

| Scénario | Test |
|---|---|
| US1-1, US1-4, FR-004 | `bats infra/tests/deploy-recette.bats` (déploiement, migration cassée, démarrage en échec → retour arrière + alerte) |
| US1-3 | `deploy-recette.bats` : verrou pris → code 2 sans rien toucher |
| US1-5, FR-015 | relecture des filtres de `recette.yml` (test `actionlint` + assertion yq sur `on.push`) |
| US2-1, US2-2, FR-006 | `infra/tests/recette-isolation.sh` sur la pile de test : 401 sans mot de passe, `X-Robots-Tag`, `/__version` |
| US2-3 | `recette-isolation.sh` : lien magique demandé → message présent dans Mailpit |
| US2-5, FR-011, FR-012 | `recette-isolation.sh` : `docker compose config` des deux projets sans volume, secret ni nom de projet commun |
| US3-1 | `deploy-recette.bats` : `reset` ne supprime que les volumes `cjd-recette_*` |

## Vérification manuelle après la première fusion

1. Fusionner une PR visible ; suivre le workflow « Recette » : durée affichée ≤ 15 min.
2. `https://recette.<domaine>/__version` (avec mot de passe) = SHA du commit fusionné.
3. Sans mot de passe : 401. Production : aucun redémarrage (`docker ps` : uptime inchangé).
4. Workflow « Recette — remise à zéro » : le contenu modifié est revenu aux données de démonstration.
