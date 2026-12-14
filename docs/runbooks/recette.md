# Runbook : activer et exploiter la recette (SPEC 024)

La recette est un second projet Docker Compose (`cjd-recette`) sur le **même VPS** que la production, sous
`https://recette.<domaine>`, protégée par mot de passe, déployée automatiquement après chaque CI verte sur `main`.
Elle n'a ni sauvegarde ni supervision ; tout ce qui s'y trouve est jetable (données de démonstration, SPEC 025).

Les commandes sur le serveur sont des actions sur la machine de production : à faire par une personne, jamais par un
automate hors de la chaîne prévue.

## Avant de commencer

- Mémoire : avec la production en marche, `free -m` doit montrer au moins **1,5 Go disponibles**. Sinon, réduire les
  limites de `infra/compose.recette.yml` avant d'activer.
- La SPEC 025 (mode démonstration) doit être livrée pour que la recette soit remplie ; sinon elle démarre vide.
- La CI de `main` doit être verte : sans cela, rien n'arrive en recette.

## Activation, dans cet ordre

1. **DNS** : `recette.<domaine>` pointe vers le VPS. À faire en premier : sans cela Caddy réessaie sans fin d'obtenir
   le certificat.
2. **Production** : une version `X.Y.Z` qui contient `import caddy-sites/*.caddy` et le réseau `cjd-recette-edge`
   est en service, et `/opt/cjd` est à jour (`git pull` : les fichiers Compose et Caddy sont lus dans le dépôt cloné).
3. **Compte dédié** (la clé ne peut lancer que le script de recette) :

   ```bash
   sudo adduser --disabled-password --gecos "" cjd-recette && sudo passwd -l cjd-recette
   sudo usermod -aG docker cjd-recette
   sudo -u cjd-recette install -d -m 700 /home/cjd-recette/.ssh
   # Une ligne dans /home/cjd-recette/.ssh/authorized_keys (droits 600) :
   # command="/opt/cjd/infra/deploy-recette.sh --from-ssh",restrict ssh-ed25519 AAAA… recette-ci
   sudo install -d -o cjd-recette -m 700 /opt/cjd/infra/.deploy-recette
   sudo -u cjd-recette docker login ghcr.io   # jeton en lecture seule des paquets (read:packages)
   ```

4. **Variables** : `infra/.env.recette` depuis `infra/.env.recette.example`, propriétaire `cjd-recette`, droits 600.
   Mots de passe et clés **différents** de la production ; `RECETTE_ADMIN_EMAILS` = les adresses du développeur et du
   bureau. `deploy-recette.sh` réécrit les lignes `RECETTE_COMMIT` et `RECETTE_PREVIOUS`.
5. **Accès public** : dans `infra/.env`, `RECETTE_AUTH_USER` et `RECETTE_AUTH_HASH`
   (`docker run --rm -it caddy:2.10.2 caddy hash-password`), puis :

   ```bash
   cd /opt/cjd/infra
   cp caddy-sites/recette.caddy.disabled caddy-sites/recette.caddy
   docker compose up -d proxy && docker compose exec proxy caddy reload --config /etc/caddy/Caddyfile
   ```

   `[À CONFIRMER]` au premier usage : si le hash (qui contient des `$`) est mal lu, l'entourer d'apostrophes dans `.env`.
6. **GitHub** : environnement `recette` avec les secrets `DEPLOY_HOST`, `RECETTE_SSH_KEY`, `RECETTE_KNOWN_HOSTS`
   (`ssh-keyscan <serveur>`, empreinte vérifiée).

## Exploiter

- Version servie : `https://recette.<domaine>/__version`. E-mails capturés : `/mailpit/`.
- Remise à zéro : GitHub → Actions → « Recette — remise à zéro ».
- Échec d'un déploiement : la version précédente reste en ligne, une alerte part (`ALERT_WEBHOOK_URL`). La base n'est
  pas restaurée ; si l'ancienne version ne démarre plus dessus, lancer la remise à zéro.
- Arrêter : supprimer `caddy-sites/recette.caddy`, recharger Caddy, puis
  `docker compose -p cjd-recette -f compose.recette.yml --env-file .env.recette down`.

## Limite assumée

`cjd-recette` est dans le groupe `docker`, ce qui permettrait en théorie d'agir sur les conteneurs de production. Seule
la restriction `command=…,restrict` de sa clé l'empêche (même limite que la clé de production). Ne jamais ajouter de clé
sans cette restriction, ni de mot de passe à ce compte.
