# Mettre en ligne une nouvelle version (SPEC 012, US1)

Une mise en production part toujours d'une **étiquette** `vX.Y.Z` posée sur `main`. Rien d'autre ne publie d'image ni
ne touche le serveur.

## 1. Publier une version (cas normal)

### À cocher avant de poser l'étiquette

- [ ] **Textes arabes relus** (SPEC 008.1) : dans [la liste de relecture](../relecture/008.1-textes-arabes.md), la partie
  « Accord » porte un nom, une date et un accord, et l'empreinte relue est identique à l'empreinte actuelle. Sinon, la
  relecture reste à faire : ne pas mettre en ligne. Ce point n'est pas contrôlé automatiquement.

### Lancer la publication

```bash
git switch main && git pull
git tag -a v1.4.0 -m "v1.4.0"
git push origin v1.4.0
```

Le workflow **Release** (onglet *Actions* de GitHub) enchaîne :

1. contrôle du format de l'étiquette (`v1.4.0` ; `v1.4`, `1.4.0` ou `v1.4.0-rc` sont refusés) ;
2. **tous** les tests (`ci.yml`) ; un seul échec → aucune image, rien ne change en ligne ;
3. publication de `cjd-api`, `cjd-site`, `cjd-proxy`, `cjd-backup` au seul tag `1.4.0` ; si l'une existe déjà, arrêt :
   une version publiée n'est jamais remplacée (corriger = publier `1.4.1`) ;
4. déploiement : connexion SSH au serveur avec la clé de déploiement, qui ne peut lancer que `infra/deploy.sh`.

Durée visée : moins de 10 minutes de l'étiquette à la version en ligne ; coupure du site de moins de 30 secondes,
pendant laquelle les visiteurs voient la page de maintenance bilingue.

## 2. Ce que fait `infra/deploy.sh`

| Étape | En cas d'échec |
|---|---|
| Verrou (un seul déploiement à la fois) | arrêt, rien touché |
| Téléchargement des images `X.Y.Z` | arrêt, rien touché, alerte |
| Migration de la base **avec la nouvelle image**, l'ancienne version restant en service | base inchangée (toutes les migrations en attente dans une transaction), ancienne version en service, alerte |
| Réécriture de la seule ligne `VERSION=` de `infra/.env`, puis démarrage | — |
| Attente de l'état sain (3 minutes au plus) | retour automatique à la version précédente, alerte |

Dernière ligne affichée : `DEPLOY OK 1.4.0 en 74 s` ou `DEPLOY FAILED 1.4.0 à l'étape migration, version en service : 1.3.2`.

## 3. Déployer ou revenir en arrière à la main

Sur le serveur, en tant que `cjd` :

```bash
cd /opt/cjd && git pull          # met à jour deploy.sh, compose.yml, Caddyfile
infra/deploy.sh 1.4.0             # n'importe quelle version déjà publiée
```

Revenir à une version précédente = déployer son numéro : `infra/deploy.sh 1.3.2`. Attention : un retour en arrière
ne défait pas les migrations ; il n'est sûr que vers la version **immédiatement** précédente (règle N-1 ci-dessous).
Au-delà, restaurer la sauvegarde de la veille (`docs/runbooks/restauration.md`).

## 4. Règle des migrations (compatibilité N-1)

La base est migrée **avant** la bascule : pendant quelques secondes, l'ancienne version tourne sur le nouveau schéma.
Une migration doit donc rester compatible avec la version précédente :

- ajouter avant de retirer : nouvelle colonne nullable ou avec valeur par défaut, nouvelle table ;
- ne jamais supprimer ni renommer une colonne encore lue par la version en service : le retrait se fait à la version
  suivante ;
- aucune instruction non transactionnelle (`CREATE INDEX CONCURRENTLY`, `VACUUM`…) dans une migration versionnée.

Détail : `.claude/rules/base-de-donnees.md`.

## 5. Installer la clé de déploiement (une fois)

Sur un poste de confiance :

```bash
ssh-keygen -t ed25519 -N "" -C "cjd-deploy" -f cjd-deploy
ssh-keyscan -t ed25519 <serveur> > known_hosts
```

Sur le serveur, dans `/home/cjd/.ssh/authorized_keys`, une ligne :

```text
restrict,command="/opt/cjd/infra/deploy.sh --from-ssh" ssh-ed25519 AAAA… cjd-deploy
```

`restrict` interdit terminal, redirections et transferts ; `command=` remplace toute commande demandée : la CI ne
peut envoyer qu'un numéro de version, validé par `deploy.sh`.

Dans GitHub, *Settings → Environments → production → Secrets* : `DEPLOY_HOST`, `DEPLOY_SSH_KEY` (contenu de
`cjd-deploy`), `DEPLOY_KNOWN_HOSTS` (contenu de `known_hosts`). Effacer ensuite `cjd-deploy` du poste.

### Protections GitHub (une fois)

- *Settings → Rules → Rulesets* : règle sur les étiquettes `v*` — création, mise à jour et suppression réservées aux
  mainteneurs (contournement : personne). Une étiquette ne peut donc être ni posée par n'importe quel contributeur,
  ni déplacée vers un autre commit.
- *Settings → Rules → Rulesets → New ruleset → Import a ruleset* : importer `infra/github/ruleset-main.json` avec le
  compte propriétaire. `main` n'accepte plus que des pull requests dont le contrôle `ci-ok` (toute la CI) est vert,
  sans contournement. À faire quand `ci-ok` existe déjà sur `main` ; une branche plus ancienne doit d'abord
  fusionner `main`. Contrôle : `gh api repos/cjd-dafort/app-cjd/rules/branches/main`.
- *Settings → Environments → production* : *Deployment branches and tags* limité aux étiquettes `v*` ; *Required
  reviewers* : un second membre du bureau ou mainteneur (`[À CONFIRMER]`), qui approuve chaque mise en production.
- Le workflow refuse de lui-même une étiquette qui ne désigne pas un commit de `main`.

**Révoquer** (fuite supposée, départ d'un mainteneur) : supprimer la ligne de `authorized_keys`, supprimer le secret
`DEPLOY_SSH_KEY`, générer une nouvelle clé.

## 6. Après un échec

- `DEPLOY FAILED … à l'étape migration` : la version en ligne n'a pas changé. Corriger la migration, publier `X.Y.Z+1`.
- `DEPLOY FAILED … à l'étape démarrage` : la version précédente a été remise. Lire les journaux de la version en
  échec : `journalctl CONTAINER_TAG=cjd-api --since "30 min ago"`.
- Workflow interrompu après la publication d'une partie des images : ce numéro ne peut plus être republié (une
  version publiée n'est jamais remplacée) ; publier le numéro suivant.
- `… à l'étape verrou` : un déploiement est déjà en cours ; attendre sa fin.
