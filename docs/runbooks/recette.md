# Runbook : activer et exploiter la recette (SPEC 024)

La recette est un second projet Docker Compose (`cjd-staging`) sur le **même VPS** que la production, sous
`https://recette.<domaine>`, protégée par mot de passe, déployée automatiquement après chaque CI verte sur `main`.
Elle n'a ni sauvegarde ni supervision ; tout ce qui s'y trouve est jetable (données de démonstration, SPEC 025).

Les commandes sur le serveur sont des actions sur la machine de production : à faire par une personne, jamais par un
automate hors de la chaîne prévue.

## Avant de commencer

- Mémoire : avec la production en marche, `free -m` doit montrer au moins **1,5 Go disponibles**. Sinon, réduire les
  limites de `infra/compose.staging.yml` avant d'activer.
- La recette se remplit seule au démarrage : `CJD_DEMO_MODE=true` (déjà dans `infra/compose.staging.yml`) charge les
  données de démonstration (SPEC 025). Le journal de l'API dit « Démonstration : N lot(s) appliqué(s) » ou « à jour ».
  Remise à zéro : workflow `staging-reset.yml` ; les données sont rechargées au démarrage suivant.
- La CI de `main` doit être verte : sans cela, rien n'arrive en recette.

## Activation, dans cet ordre

1. **DNS** : `recette.<domaine>` pointe vers le VPS. À faire en premier : sans cela Caddy réessaie sans fin d'obtenir
   le certificat.
2. **Production** : une version `X.Y.Z` qui contient `import caddy-sites/*.caddy` et le réseau `cjd-staging-edge`
   est en service. Sur le serveur, enchaîner `git pull` et le déploiement sans délai (les fichiers Compose et Caddy
   sont lus dans le dépôt cloné : un redémarrage entre les deux empêcherait le proxy de démarrer).
3. **Compte dédié** (la clé ne peut lancer que le script de recette) :

   ```bash
   sudo adduser --disabled-password --gecos "" cjd-staging && sudo passwd -l cjd-staging
   sudo usermod -aG docker cjd-staging
   sudo -u cjd-staging install -d -m 700 /home/cjd-staging/.ssh
   # Dossier propre à la recette ; la CI y envoie elle-même les fichiers de déploiement (étape « sync »).
   sudo install -d -o root -g root -m 755 /opt/cjd-staging/bin
   sudo install -d -o cjd-staging -g cjd-staging -m 750 /opt/cjd-staging/infra /opt/cjd-staging/infra/.deploy-staging
   # Point d'entrée SSH, installé UNE FOIS depuis le dépôt (root, non modifiable par cjd-staging ; jamais remplacé par la CI) :
   sudo install -o root -g root -m 755 infra/staging-entry.sh /opt/cjd-staging/bin/staging-entry.sh
   # Une ligne dans /home/cjd-staging/.ssh/authorized_keys (droits 600) :
   # command="/opt/cjd-staging/bin/staging-entry.sh",restrict ssh-ed25519 AAAA… recette-ci
   sudo -u cjd-staging docker login ghcr.io   # jeton en lecture seule des paquets (read:packages)
   ```

4. **Variables** : `/opt/cjd-staging/infra/.env.staging` depuis `.env.staging.example` (envoyé par la CI au premier déploiement ; sinon le copier depuis le dépôt), propriétaire `cjd-staging`, droits 600.
   Jamais de droit d'écriture sur `infra/` pour ce compte. Mots de passe et clés **différents** de la production ; `STAGING_ADMIN_EMAILS` = les adresses du développeur et du
   bureau. La version en service est écrite par le script dans `.deploy-staging/version.env`.
5. **Accès public** : dans `infra/.env`, `STAGING_AUTH_USER` et `STAGING_AUTH_HASH`
   (`docker run --rm -it caddy:2.10.2 caddy hash-password`), puis :

   ```bash
   cd /opt/cjd/infra
   cp caddy-sites/staging.caddy.disabled caddy-sites/staging.caddy
   # Valider AVANT de recréer le proxy : une configuration fausse ferait aussi tomber le site de production.
   docker compose run --rm --no-deps proxy caddy validate --config /etc/caddy/Caddyfile \
     && docker compose up -d proxy && docker compose exec proxy caddy reload --config /etc/caddy/Caddyfile
   ```

   Le hash contient des `$` : l'écrire entre apostrophes (`STAGING_AUTH_HASH='$2a$…'`). Si la validation échoue,
   supprimer `caddy-sites/staging.caddy`. Choisir un mot de passe long et aléatoire (aucune limite d'essais).
6. **GitHub** : environnement `recette`, « Deployment branches » limité à **`main`** (sinon une branche modifiée
   pourrait lire la clé ; vérifier de même l'environnement `production`), avec les secrets `DEPLOY_HOST`, `STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS`, `STAGING_ALERT_WEBHOOK_URL`
   (`ssh-keyscan <serveur>`, empreinte vérifiée).

## Fichiers lus sur le serveur

Les images viennent du commit déployé. `compose.staging.yml`, `Caddyfile.staging`, `routes.caddy`, `snippets.caddy`,
`.env.staging.example` et `deploy-staging.sh` sont envoyés par la CI à chaque déploiement dans `/opt/cjd-staging/infra`
(`staging-entry.sh sync`, liste blanche) : plus de `git pull` à faire pour la recette. Seul `staging-entry.sh` est installé à
la main ; le réinstaller si `infra/staging-entry.sh` change. Une variable ajoutée à `.env.staging.example` reste à
reporter à la main dans `.env.staging`.

## Exploiter

- Version servie : `https://recette.<domaine>/__version`. E-mails capturés : `/mailpit/`.
- Remise à zéro : GitHub → Actions → « Recette — remise à zéro ».
- Échec d'un déploiement : la version précédente reste en ligne, une alerte part (`ALERT_WEBHOOK_URL`). La base n'est
  pas restaurée ; si l'ancienne version ne démarre plus dessus, lancer la remise à zéro.
- Arrêter : supprimer `caddy-sites/staging.caddy`, recharger Caddy, puis
  `docker compose -p cjd-staging -f compose.staging.yml --env-file .env.staging --env-file .deploy-staging/version.env down`.

## Limites assumées

La recette est un sous-domaine du site : du code non encore publié qui y contiendrait une faille XSS pourrait poser des
cookies pour tout le domaine et affaiblir la protection CSRF de la production. Un domaine distinct l'éviterait.

`cjd-staging` est dans le groupe `docker`, ce qui permettrait en théorie d'agir sur les conteneurs de production. Seule
la restriction `command=…,restrict` de sa clé l'empêche (même limite que la clé de production). Ne jamais ajouter de clé
sans cette restriction, ni de mot de passe à ce compte.
