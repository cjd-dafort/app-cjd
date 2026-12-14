# Data Model: Déploiement en recette

Aucune table ni migration. Les « entités » sont des éléments de configuration.

## Environnement de recette

| Élément | Valeur | Règle |
|---|---|---|
| Projet Compose | `cjd-staging` | figé dans `deploy-staging.sh` ; ≠ projet de production |
| Fichier de variables | `infra/.env.staging` (ignoré par git) | secrets propres : `DB_PASSWORD`, `CJD_PREVIEW_SECRET` (FR-011) |
| Volumes | `cjd-staging_pgdata`, `cjd-staging_media` | jamais montés par la production ; non sauvegardés (FR-014) |
| Réseau d'entrée | `cjd-staging-edge` | déclaré par `compose.yml` (production), externe pour la recette ; seul lien entre les deux |
| Bloc Caddy | `infra/caddy-sites/staging.caddy` (ignoré par git) | absent → production inchangée ; présent → `STAGING_AUTH_USER` et `STAGING_AUTH_HASH` obligatoires |
| Profil de l'API | `recette` | mode démonstration accepté (SPEC 025) ; jamais `prod` seul |
| Comptes | `STAGING_ADMIN_EMAILS` | créés par `create-admin` après démarrage à vide et après `reset` |
| Adresse | `recette.{$DOMAINE}` | `basic_auth` + `X-Robots-Tag: noindex, nofollow` |

## Version de recette

| Champ | Format | Règle |
|---|---|---|
| `STAGING_COMMIT` (dans `.deploy-staging/version.env`) | `^[0-9a-f]{40}$` | commit de `main` ; images `sha-<commit>` |
| `STAGING_PREVIOUS` | idem ou vide | dernier commit déployé avec succès ; cible du retour arrière |

États : `en attente` (CI) → `déployée` | `refusée` (tests rouges, rien ne change) | `échouée` (retour à
`STAGING_PREVIOUS`, alerte).
