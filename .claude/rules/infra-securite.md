---
paths:
  - "infra/**"
  - ".github/**"
  - "scripts/**"
  - "**/.env*"
---
# Infrastructure, exploitation et sécurité

Référence : spec technique §11 et §12, ADR-0004 (e-mail), ADR-0006 (Compose puis Kubernetes), ADR-0009, SPEC 012.

## Secrets

- Jamais de mot de passe, clé ou `.env` dans le dépôt ni dans les journaux.
- `infra/.env` n'est jamais lu (`deny` de `.claude/settings.json`) ni écrit **(hook : secrets)** : demander les
  valeurs à l'utilisateur ; modèle : `.env.example`. Clés et certificats (`*.pem`, `*.key`, `*.p12`, `*.jks`)
  idem.

## Configuration

- V1 : `compose.yml` + `Caddyfile` + `.env`. Toute nouvelle configuration passe par une variable d'environnement
  (prépare la V2 Kubernetes : ConfigMap / SealedSecret).
- Versions d'images figées en production (pas de `latest`).
- Le site SSR n'accepte que les hôtes de `NG_ALLOWED_HOSTS` : ajouter le domaine quand il est connu.

## Recette (SPEC 024)

- La recette tourne sur le VPS de production : son serveur, sa clé et son déploiement manuel suivent les mêmes règles de
  confirmation que la production. Déploiement : uniquement `staging.yml` → `staging-entry.sh` (installé une fois à la main dans `/opt/cjd-staging/bin`) → `infra/deploy-staging.sh`, que la CI envoie dans `/opt/cjd-staging/infra` (liste blanche).
- **Données réelles du club (SPEC 038)** : le dépôt est public, aucun classeur ni fichier de `data/` n'y entre
  **(hook : club-data)**, contrôle repris en CI (`.github/scripts/check-no-club-data.sh`). Jamais de nom, téléphone ou
  montant réel dans le code, les tests, les commits ou les journaux. Chargement en recette : `infra/import-staging.sh`, à
  la main, après confirmation ; refusé en production.

## Exploitation (SPEC 012)

- Pile de production : `proxy`, `site`, `api`, `db`, `mail`, `backup`, `monitor` ; en test : `compose.yml` +
  `compose.test.yml` (domaine `localhost`, Mailpit).
- Mise en production : uniquement par `infra/deploy.sh X.Y.Z` (lancé par `release.yml` avec une clé SSH restreinte à
  ce script, ou à la main). Le script migre la base avec la nouvelle image **avant** de basculer, puis remet la
  version précédente si la nouvelle n'est pas saine en 3 minutes.
- Sauvegarde : service `backup` à 03 h 00 (avant le nettoyage des médias de 03 h 30), base + volume `media`
  **entier** (dossier `private/` compris) + `mail_data` + `kuma_data`, chiffrés par `age` avec la clé **publique**
  seule. La clé **privée** n'est jamais sur le serveur ni dans le dépôt.
- Restauration : `infra/backup/restore.sh`, procédure `docs/runbooks/restauration.md` ; refus sur une pile déjà
  remplie sans `--force`.
- Supervision : Uptime Kuma (`monitor`) lié à `127.0.0.1:3001`, accessible par tunnel SSH seulement, jamais publié
  par Caddy ; signal de vie externe chaque minute (`infra/backup/heartbeat.sh`).
- Journaux : pilote `journald` (30 jours au plus, `infra/host/journald-cjd.conf`). Aucun journal d'accès (Caddy sans
  directive `log`, Tomcat sans `accesslog`) : il contiendrait des adresses IP.
- `/actuator/**` et `/media/private/**` ne sont jamais servis depuis Internet (404 dans le `Caddyfile`).
- Tout script `infra/**/*.sh` passe `shellcheck` et a ses tests `bats` dans `infra/tests/`.

## Actions soumises à confirmation (FR-016)

| Action | Mécanisme actuel |
|---|---|
| `git push --force`, `git reset --hard`, `rm -rf`, suppression de branche locale ou distante, `git push` vers `main` | `deny` de `.claude/settings.json` |
| Commande Docker sur la pile de production (`docker compose -f infra/compose.yml …`), `ssh`, `scp` | `ask` de `.claude/settings.json` |
| Fusion de PR (`gh pr merge`) | `ask` de `.claude/settings.json` ; `ci-ok` obligatoire sur `main` (`infra/github/ruleset-main.json`, à importer par le propriétaire du dépôt) |
| Suppression de données, secrets et `.env`, modification de l'artifact de maquette, changement de la constitution | règle écrite (`CLAUDE.md`, « Autonomie ») ; `.env` : hook `secrets` |
