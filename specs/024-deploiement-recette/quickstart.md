# Quickstart: valider la recette

## Prérequis (une fois, voir `docs/runbooks/recette.md`)

1. DNS `recette.<domaine>` → VPS (avant tout le reste).
2. `infra/.env.recette` rempli depuis `.env.recette.example` ; `RECETTE_AUTH_HASH` = `caddy hash-password`.
3. Utilisateur `cjd-recette` et clé restreinte ; secrets de l'environnement GitHub `recette`.
4. Une version `X.Y.Z` de production contenant `import caddy-sites/*.caddy` et le réseau `cjd-recette-edge` est en
   service ; puis `cp infra/caddy-sites/recette.caddy.disabled infra/caddy-sites/recette.caddy` et rechargement de
   Caddy.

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

1. Fusionner une PR visible ; quand « CI » est verte, suivre le workflow « Recette » : durée affichée ≤ 10 min (US1-1).
   Vérifications manuelles assumées (impossibles en CI) : US1-1 sur le vrai VPS, US2-4, US2-6.
2. `https://recette.<domaine>/__version` (avec mot de passe) = SHA du commit fusionné.
3. Sans mot de passe : 401. Production : aucun redémarrage (`docker ps` : uptime inchangé) ; `docker stats` pendant
   le déploiement : temps de réponse du domaine principal stable (US2-6).
4. Mailpit : se connecter au backoffice de recette avec une adresse de `RECETTE_ADMIN_EMAILS` ; le lien arrive dans
   `/mailpit/`.
5. Workflow « Recette — remise à zéro » : le contenu modifié est revenu aux données de démonstration.
