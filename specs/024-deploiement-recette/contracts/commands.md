# Contracts: commandes de la recette

## `infra/deploy-recette.sh`

```text
deploy-recette.sh <sha40>     déploie le commit (images sha-<sha40>)
deploy-recette.sh reset       base et médias de recette vidés, redémarrage sur le commit en service, comptes recréés
deploy-recette.sh --from-ssh  argument lu dans SSH_ORIGINAL_COMMAND (clé restreinte)
```

| Code | Sens |
|---|---|
| 0 | `DEPLOY OK <sha> en N s` ou `RESET OK <sha>` sur la sortie |
| 1 | argument invalide (ni 40 hex, ni `reset`) |
| 2 | échec ou verrou pris : `DEPLOY FAILED <sha> à l'étape <étape>, version en service : <sha précédent>` + alerte |

Garanties : n'appelle Compose qu'avec `-p cjd-recette -f compose.recette.yml --env-file .env.recette` ; ne supprime
que des volumes au préfixe `cjd-recette_`.

## Workflows

| Workflow | Déclencheur | Secrets (environnement GitHub `recette`) |
|---|---|---|
| `recette.yml` | `workflow_run` de « CI » réussi sur un push de `main` ; ignoré si seuls `docs/**`, `specs/**`, `**/*.md`, `.claude/**` changent | `DEPLOY_HOST`, `RECETTE_SSH_KEY`, `RECETTE_KNOWN_HOSTS` |
| `recette-reset.yml` | `workflow_dispatch` | idem |

## Surface HTTP `https://recette.<domaine>`

| Requête | Réponse |
|---|---|
| sans identifiants | 401, `WWW-Authenticate: Basic` |
| avec identifiants, toute page | réponse de l'application + `X-Robots-Tag: noindex, nofollow` |
| `/__version` | 200, texte : le commit servi |
| `/mailpit/` | interface de capture des e-mails |
| `/actuator*` | 404 |
