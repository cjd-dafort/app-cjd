# infra/ — règles de déploiement

Référence : spec technique §11 et §12, ADR-0004 (e-mail) et ADR-0006 (Compose puis Kubernetes).

- V1 : `compose.yml` + `Caddyfile` + `.env` (jamais commité ; modèle : `.env.example`).
- Ne lis pas et n'écris pas `infra/.env` : demande-moi les valeurs.
- Toute nouvelle configuration passe par une variable d'environnement (prépare la V2 Kubernetes : ConfigMap / SealedSecret).
- Versions d'images figées en production (pas de `latest`).
- Le site SSR n'accepte que les hôtes de `NG_ALLOWED_HOSTS` : ajoute le domaine quand il est connu.
- Commandes Docker qui modifient le serveur de production : jamais sans ma confirmation explicite.

## Exploitation (SPEC 012)

- Pile de production : `proxy`, `site`, `api`, `db`, `mail`, `backup`, `monitor` ; en test : `compose.yml` + `compose.test.yml` (domaine `localhost`, Mailpit).
- Mise en production : uniquement par `infra/deploy.sh X.Y.Z` (lancé par `release.yml` avec une clé SSH restreinte à ce script, ou à la main). Le script migre la base avec la nouvelle image **avant** de basculer, puis remet la version précédente si la nouvelle n'est pas saine en 3 minutes.
- Sauvegarde : service `backup` à 03 h 00 (avant le nettoyage des médias de 03 h 30), base + volume `media` **entier** (dossier `private/` compris) + `mail_data` + `kuma_data`, chiffrés par `age` avec la clé **publique** seule. La clé **privée** n'est jamais sur le serveur ni dans le dépôt.
- Restauration : `infra/backup/restore.sh`, procédure `docs/runbooks/restauration.md` ; refus sur une pile déjà remplie sans `--force`.
- Supervision : Uptime Kuma (`monitor`) lié à `127.0.0.1:3001`, accessible par tunnel SSH seulement, jamais publié par Caddy ; signal de vie externe chaque minute (`infra/backup/heartbeat.sh`).
- Journaux : pilote `journald` (30 jours au plus, `infra/host/journald-cjd.conf`). Aucun journal d'accès (Caddy sans directive `log`, Tomcat sans `accesslog`) : il contiendrait des adresses IP.
- `/actuator/**` et `/media/private/**` ne sont jamais servis depuis Internet (404 dans le `Caddyfile`).
- Tout script `infra/**/*.sh` passe `shellcheck` et a ses tests `bats` dans `infra/tests/`.
