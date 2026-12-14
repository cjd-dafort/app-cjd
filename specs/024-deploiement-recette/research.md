# Research: Déploiement automatique en recette

## R-01 Déclencheur et enchaînement

- **Decision**: `recette.yml` sur `push: branches: [main]` avec `paths-ignore: ['docs/**', 'specs/**', '**/*.md',
  '.claude/**']` ; jobs `ci` (`uses: ./.github/workflows/ci.yml`) → `images` → `deploy`. `concurrency: { group:
  recette, cancel-in-progress: false }` : GitHub garde au plus une exécution en attente et remplace l'ancienne par la
  plus récente (FR-003).
- **Rationale**: même schéma que `release.yml` ; le filtre de chemins réalise FR-015 ; une PR ou une autre branche ne
  déclenche rien (FR-002).
- **Alternatives**: `workflow_run` sur la fin de `ci.yml` (pas de filtre de chemins, SHA plus délicat) ; supprimer
  `push: main` de `ci.yml` pour éviter la double exécution (perd la CI sur `main` pour les fusions docs seules) —
  écarté, le coût en minutes est acceptable.

## R-02 Identification des images

- **Decision**: images `cjd-api`, `cjd-site`, `cjd-proxy` étiquetées `sha-<40 caractères>` ; pas de `cjd-backup`
  (pas de sauvegarde, FR-014). Purge GHCR des étiquettes `sha-*` de plus de 30 jours par le job (`actions/delete-package-versions`).
- **Rationale**: FR-005 : jamais de forme `X.Y.Z`, donc le garde-fou « version déjà publiée » de `release.yml`
  n'est jamais concerné ; la production n'accepte que `X.Y.Z` (`deploy.sh`).
- **Alternatives**: noms distincts `cjd-api-recette` (doublerait les paquets) ; `latest`/`main` mutable (ne nomme pas
  le commit, retour arrière impossible).

## R-03 Hébergement et routage

- **Decision**: projet Compose `cjd-recette` sur le même VPS ; son proxy (image `cjd-proxy`, `Caddyfile.recette`,
  `auto_https off`, port 80 interne) n'expose aucun port. Le Caddy de production a un bloc `recette.{$DOMAINE}` :
  `basic_auth` (hash bcrypt dans `RECETTE_AUTH_HASH`), `header X-Robots-Tag "noindex, nofollow"`,
  `reverse_proxy recette-proxy:80`, via un réseau Docker externe `cjd-recette-edge` créé une fois.
  Si la recette est arrêtée, ce bloc répond 502 sans effet sur le domaine principal.
- **Rationale**: un seul port 443 ; certificat obtenu et renouvelé par le Caddy existant ; la seule modification de
  la production est livrée par une version `X.Y.Z` normale, une fois.
- **Alternatives**: VPS distinct (reste l'option si mémoire insuffisante, `[À CONFIRMER]`) ; Caddy de recette sur
  8443 (adresse non standard).

## R-04 Déploiement et retour arrière

- **Decision**: `infra/deploy-recette.sh <sha>|reset` : verrou `flock` propre à la recette ; `pull` ; migration avec
  la nouvelle image (`run --rm api migrate`) ; écriture de `RECETTE_COMMIT=` dans `.env.recette` ; `up -d --wait`
  (3 min) ; en échec, retour au commit précédent sans restaurer la base, alerte par `ALERT_WEBHOOK_URL` (même canal
  que la SPEC 012). `-p cjd-recette` et `--env-file .env.recette` sont figés dans le script : il ne peut pas viser
  le projet de production. Logique commune avec `deploy.sh` extraite seulement si elle reste lisible ; sinon
  duplication assumée (deux scripts courts, testés séparément).
- **Rationale**: FR-004, FR-012, clarification du 2026-12-14 (N-1).
- **Alternatives**: paramétrer `deploy.sh` (risque de régression sur la production, validation `X.Y.Z` à assouplir).

## R-05 Accès SSH

- **Decision**: utilisateur `cjd-recette` sur le VPS, membre du groupe `docker`, clé dans `authorized_keys` avec
  `command="/opt/cjd/infra/deploy-recette.sh --from-ssh",restrict` ; secrets GitHub dans l'environnement
  `recette` (`RECETTE_SSH_KEY`, `RECETTE_KNOWN_HOSTS`, `DEPLOY_HOST`). Argument accepté : `^[0-9a-f]{40}$` ou
  `reset`.
- **Rationale**: une clé compromise ne permet que de déployer un commit de recette ou de la remettre à zéro.
- **Note**: le groupe `docker` reste puissant ; même limite que la clé de production (SPEC 012).

## R-06 Données et e-mail

- **Decision**: `CJD_DEMO_MODE=true` (réglage de la SPEC 025) dans `compose.recette.yml` ; SMTP vers `mailpit:1025`
  sans authentification ; interface Mailpit servie sous `/mailpit/` (`MP_WEBROOT=/mailpit/`) derrière le même mot de
  passe. Pas de serveur Stalwart, pas de `backup`, pas de `monitor` dans le projet de recette (FR-014).
- **Reset**: `down` puis suppression des seuls volumes `cjd-recette_pgdata` et `cjd-recette_media` (noms écrits en
  dur, vérifiés par préfixe `cjd-recette_`), puis `up --wait` : les migrations de démonstration rechargent les données.
- **Dépendance**: tant que la SPEC 025 n'est pas livrée, la recette démarre vide (structure seule).

## R-07 Page d'état

- **Decision**: `Caddyfile.recette` : `respond /__version "{$RECETTE_COMMIT}"` (texte brut). Derrière le mot de passe
  (FR-006, FR-007). Le résumé du workflow affiche aussi le commit et la durée (SC-001).

## R-08 Ressources

- **Decision**: limites mémoire recette : api 768 Mo (`-Xmx512m`), db 256 Mo, site 256 Mo, mailpit 64 Mo ;
  `[À CONFIRMER]` mémoire réelle du VPS avant activation (docs/exploitation/recette.md : `free -m` ≥ 1,5 Go
  disponibles avec la production en marche).
