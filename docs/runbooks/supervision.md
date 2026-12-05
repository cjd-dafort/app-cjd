# Supervision et alertes (SPEC 012, US3)

But : être prévenu quand le site est en panne depuis plus de 5 minutes (même si le serveur entier est éteint), quand
une sauvegarde n'a pas eu lieu, ou quand le certificat expire bientôt ; ne pas l'être pour une coupure plus courte.

Valeurs encore inconnues : canal d'alerte et destinataires `[À CONFIRMER]`, service externe de signal de vie
`[À CONFIRMER]`.

## 1. Accès à Uptime Kuma

Uptime Kuma (service `monitor`) n'écoute que sur `127.0.0.1:3001` du serveur ; il n'est jamais publié sur Internet.

```bash
ssh -L 3001:127.0.0.1:3001 cjd@<serveur>
# puis, sur le poste : http://localhost:3001
```

Au premier accès, créer le compte d'administration de Kuma (mot de passe dans le gestionnaire du bureau).
Ses réglages sont dans le volume `kuma_data`, sauvegardé chaque nuit.

## 2. Moniteurs à créer

Tous avec **intervalle 60 s** et **4 nouvelles tentatives** (alerte au 5e échec consécutif, soit 5 minutes).

| Nom | Type | Cible | Remarque |
|---|---|---|---|
| Site public | HTTP(s) | `https://<domaine>/fr` | code 200 attendu |
| Santé de l'API | HTTP(s) | `http://api:8080/actuator/health` | réseau interne (jamais exposé) |
| Messagerie | TCP | `mail:25` | |
| Certificat | (option du moniteur « Site public ») | « Notifier l'expiration du certificat » à **14 jours** | |
| Sauvegarde | Push | — | intervalle **25 h** ; URL → `BACKUP_PUSH_URL` |
| Déploiement | Push | — | URL → `ALERT_WEBHOOK_URL` ; `deploy.sh` l'appelle avec `status=down` en cas d'échec |

Recopier les URL des deux moniteurs « Push » dans `infra/.env` (`BACKUP_PUSH_URL`, `ALERT_WEBHOOK_URL`), puis
`docker compose up -d backup`.

## 3. Canal d'alerte

Dans Kuma, *Paramètres → Notifications* : e-mail (SMTP d'un fournisseur **externe**, pas Stalwart : si le serveur
tombe, Stalwart tombe avec lui) ou Telegram. Destinataires : au moins deux membres du bureau `[À CONFIRMER]`.
Activer la notification sur tous les moniteurs, avec le message de rétablissement.

## 4. Signal de vie externe (serveur éteint)

Kuma tourne sur le serveur : il ne peut pas signaler l'arrêt du serveur lui-même. Un service externe gratuit de type
« dead man's switch » (par exemple healthchecks.io `[À CONFIRMER]`) attend un signal chaque minute :

1. créer un contrôle : **période 1 minute, grâce 5 minutes**, même canal d'alerte que Kuma ;
2. copier son URL de ping dans `EXTERNAL_HEARTBEAT_URL` (`infra/.env`), puis `docker compose up -d backup`.

Le service `backup` appelle cette URL chaque minute **seulement si** `https://<domaine>/fr` répond 200
(`infra/backup/heartbeat.sh`). Site en panne ou serveur éteint → plus de signal → alerte après 5 minutes.

## 5. Vérification (à faire une fois, puis à chaque changement de canal)

| Essai | Comment | Attendu | Résultat (date, initiales) |
|---|---|---|---|
| Coupure courte | `docker compose stop site` 2 min, puis `start` | **aucune** alerte | |
| Panne du site | `docker compose stop site` 6 min | alerte avant la 6e minute, puis message de rétablissement | |
| Serveur éteint | `sudo systemctl stop docker` 6 min (hors heures de visite) | alerte du service externe | |
| Sauvegarde manquée | mettre le moniteur « Sauvegarde » en intervalle 2 min, attendre | alerte ; remettre 25 h | |
| Déploiement en échec | `curl "<ALERT_WEBHOOK_URL>?status=down&msg=essai"` | alerte | |
| Certificat | lire la date d'expiration affichée par Kuma | > 14 jours | |
