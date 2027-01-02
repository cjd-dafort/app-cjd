# Runbook : activer et exploiter la recette (SPEC 024)

La recette est un second projet Docker Compose (`cjd-staging`) sur le **même VPS** que la production, avec
**son propre Caddy**, indépendant de celui de la production (qui sert le domaine sur 80/443). La recette est servie
en HTTP sur `http://<IP du VPS>:9091`, protégée par mot de passe, déployée automatiquement après chaque CI verte sur `main`.
Elle n'a ni sauvegarde ni supervision ; tout ce qui s'y trouve est jetable : données de démonstration (SPEC 025), ou
données réelles du club chargées à la main (SPEC 038, voir « Données réelles du club »).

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

1. **Pare-feu** : ouvrir `9091/tcp` sur le VPS (`sudo ufw allow 9091/tcp`). Pas de DNS ni de certificat : la recette
   est jointe par l'adresse IP du VPS. La production n'est pas modifiée.
2. **Production** : aucune action (ses fichiers n'ont plus de lien avec la recette).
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
5. **Accès** : dans `/opt/cjd-staging/infra/.env.staging`, renseigner `STAGING_HOST` (IP du VPS), `STAGING_AUTH_USER` et
   `STAGING_AUTH_HASH` (`docker run --rm -it caddy:2 caddy hash-password`). Le hash contient des `$` : l'écrire entre
   apostrophes (`STAGING_AUTH_HASH='$2a$…'`). Choisir un mot de passe long et aléatoire (aucune limite d'essais).
   Le trafic est en HTTP : ne jamais réutiliser un mot de passe de production.
6. **GitHub** : environnement `recette`, « Deployment branches » limité à **`main`** (sinon une branche modifiée
   pourrait lire la clé ; vérifier de même l'environnement `production`), avec les secrets `DEPLOY_HOST`, `STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS`, `STAGING_ALERT_WEBHOOK_URL`
   (`ssh-keyscan <serveur>`, empreinte vérifiée).

## Fichiers lus sur le serveur

Les images viennent du commit déployé. `compose.staging.yml`, `Caddyfile.staging`, `routes.caddy`, `snippets.caddy`,
`.env.staging.example`, `deploy-staging.sh` et `import-staging.sh` sont envoyés par la CI à chaque déploiement dans `/opt/cjd-staging/infra`
(`staging-entry.sh sync`, liste blanche) : plus de `git pull` à faire pour la recette. Seul `staging-entry.sh` est installé à
la main ; le réinstaller si `infra/staging-entry.sh` change. Une variable ajoutée à `.env.staging.example` reste à
reporter à la main dans `.env.staging`.

## Exploiter

- Version servie : `http://<IP du VPS>:9091/__version`. E-mails capturés : `/mailpit/`.
- Remise à zéro : GitHub → Actions → « Recette — remise à zéro ».
- Échec d'un déploiement : la version précédente reste en ligne, une alerte part (`ALERT_WEBHOOK_URL`). La base n'est
  pas restaurée ; si l'ancienne version ne démarre plus dessus, lancer la remise à zéro.
- Arrêter :
  `docker compose -p cjd-staging -f compose.staging.yml --env-file .env.staging --env-file .deploy-staging/version.env down`.

## Données réelles du club (SPEC 038)

À faire à la main, sur décision du développeur. La remise à zéro efface tout ce qui a été saisi en recette.

1. **Une fois, avant de fusionner la SPEC 038** : réinstaller `staging-entry.sh` (étape 3 de l'activation). Sa liste
   blanche a un fichier de plus ; l'ancienne version refuserait l'envoi des fichiers et donc tout déploiement.
2. Dans `/opt/cjd-staging/infra/.env.staging`, ajouter la ligne `STAGING_DEMO_LOCATIONS=classpath:db/demo/site` : le site
   garde son contenu de démonstration, le registre et la caisse restent vides. Sans elle, le chargement est refusé.
3. Remise à zéro : GitHub → Actions → « Recette — remise à zéro ».
4. Copier les classeurs par un canal chiffré, dans un dossier neuf qui ne contient qu'eux :
   `ssh <compte>@<IP du VPS> mkdir -m 700 classeurs`, puis
   `scp data/{Adhesions,Versements,Entrees,Sorties}.xlsx data/decisions.csv <compte>@<IP du VPS>:classeurs/`.
5. À blanc : `sudo /opt/cjd-staging/infra/import-staging.sh ~/classeurs --author=<e-mail d'un administrateur de la recette>`.
   Corriger `decisions.csv` tant que le code n'est pas 0.
6. Charger : la même commande avec `--apply`. Les classeurs sont supprimés du serveur après un chargement réussi.
7. Vérifier les totaux affichés, puis l'absence de `[DÉMO]` au registre et en caisse, et celle du dossier
   `~/classeurs` : si la connexion est tombée pendant le chargement, il faut le supprimer à la main.

Recharger : revenir à l'étape 3. Les redéploiements gardent les données ; un second chargement est refusé.

**À savoir** : la recette est servie en HTTP, choix accepté pour ces données ; noms, téléphones et montants
circulent sans chiffrement entre le navigateur et le serveur. Les relances et les reçus WhatsApp ouvrent une
conversation avec de **vrais membres** : ne rien envoyer pendant un essai. Les e-mails, eux, restent capturés.
Chaque personne qui a un compte trésorier ou administrateur de la recette voit ces données.

Revenir à la démonstration : retirer la ligne `STAGING_DEMO_LOCATIONS`, puis remise à zéro aussitôt, sans fusion
entre les deux : un déploiement chargerait la démonstration par-dessus les données réelles.

## Limites assumées

La recette est servie en HTTP clair sur l'IP du VPS : le mot de passe de recette et les cookies de session de
démonstration circulent sans chiffrement (aucun secret de production ; les données réelles du club, si elles sont chargées, circulent de même). En contrepartie, elle ne
partage ni domaine ni cookies avec la production.

`cjd-staging` est dans le groupe `docker`, ce qui permettrait en théorie d'agir sur les conteneurs de production. Seule
la restriction `command=…,restrict` de sa clé l'empêche (même limite que la clé de production). Ne jamais ajouter de clé
sans cette restriction, ni de mot de passe à ce compte.
