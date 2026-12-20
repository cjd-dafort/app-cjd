# Contracts: commandes de la recette

## `infra/staging-entry.sh` (commande forcée de la clé SSH de la CI)

```text
sync                  archive tar sur stdin : fichiers de déploiement (liste blanche) copiés dans /opt/cjd-staging/infra
<sha40> | reset       lance infra/deploy-staging.sh --from-ssh
```

Installé une fois à la main (root) ; toute autre commande ou archive hors liste : code 1.

## `infra/deploy-staging.sh`

```text
deploy-staging.sh <sha40>     déploie le commit (images sha-<sha40>)
deploy-staging.sh reset       base et médias de recette vidés, redémarrage sur le commit en service, comptes recréés
deploy-staging.sh --from-ssh  argument lu dans SSH_ORIGINAL_COMMAND (clé restreinte)
```

| Code | Sens |
|---|---|
| 0 | `DEPLOY OK <sha> en N s` ou `RESET OK <sha>` sur la sortie |
| 1 | argument invalide (ni 40 hex, ni `reset`) |
| 2 | échec ou verrou pris : `DEPLOY FAILED <sha> à l'étape <étape>, version en service : <sha précédent>` + alerte |

Garanties : n'appelle Compose qu'avec `-p cjd-staging -f compose.staging.yml --env-file .env.staging` ; ne supprime
que des volumes au préfixe `cjd-staging_`.

## Workflows

| Workflow | Déclencheur | Secrets (environnement GitHub `recette`) |
|---|---|---|
| `staging.yml` | `workflow_run` de « CI » réussi sur un push de `main` ; ignoré si seuls `docs/**`, `specs/**`, `**/*.md`, `.claude/**` changent | `DEPLOY_HOST`, `STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS` |
| `staging-reset.yml` | `workflow_dispatch` | idem |

## Surface HTTP `https://recette.<domaine>`

| Requête | Réponse |
|---|---|
| sans identifiants | 401, `WWW-Authenticate: Basic` |
| avec identifiants, toute page | réponse de l'application + `X-Robots-Tag: noindex, nofollow` |
| `/__version` | 200, texte : le commit servi |
| `/mailpit/` | interface de capture des e-mails |
| `/actuator*` | 404 |
