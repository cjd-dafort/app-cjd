# Research: Déploiement automatique en recette

## R-01 Déclencheur et enchaînement

- **Decision**: `staging.yml` sur `workflow_run: { workflows: [CI], types: [completed], branches: [main] }` ; le
  premier job exige `github.event.workflow_run.conclusion == 'success'` et `event == 'push'`, prend
  `github.event.workflow_run.head_sha`, puis vérifie par `git diff --name-only <sha>^ <sha>` qu'au moins un fichier
  hors `docs/**`, `specs/**`, `**/*.md`, `.claude/**` a changé (sinon arrêt propre, FR-015). Jobs `gate` → `images`
  → `deploy`. `concurrency: { group: staging, cancel-in-progress: false }` : GitHub garde au plus une exécution en
  attente et remplace l'ancienne par la plus récente (FR-003). Avant le déploiement, le job vérifie que `head_sha`
  est toujours sur `origin/main`.
- **Rationale**: la CI dure 19 à 23 min sur `main` (exécutions du 2026-12-12) ; la relancer dans `staging.yml`
  doublerait le coût et la durée. `workflow_run` ne part qu'après une CI verte (FR-002) et ne voit ni PR ni autre
  branche. SC-001 est mesuré depuis la fin de la CI (clarification du 2026-12-14).
- **Alternatives**: `push: main` + `uses: ci.yml` (CI exécutée deux fois, > 15 min) ; sous-ensemble rapide des tests
  (contraire à FR-001 « tests complets »).
- **Constat**: la CI de `main` est rouge sur les dernières fusions ; tant qu'elle l'est, rien n'arrive en recette
  (comportement voulu, FR-002), à corriger hors de cette spec.

## R-02 Identification des images

- **Decision**: images `cjd-api`, `cjd-site`, `cjd-proxy` étiquetées `sha-<40 caractères>` ; pas de `cjd-backup`
  (pas de sauvegarde, FR-014). Purge GHCR des étiquettes `sha-*` de plus de 30 jours par le job (`actions/delete-package-versions`).
- **Rationale**: FR-005 : jamais de forme `X.Y.Z`, donc le garde-fou « version déjà publiée » de `release.yml`
  n'est jamais concerné ; la production n'accepte que `X.Y.Z` (`deploy.sh`).
- **Alternatives**: noms distincts `cjd-api-recette` (doublerait les paquets) ; `latest`/`main` mutable (ne nomme pas
  le commit, retour arrière impossible).

## R-03 Hébergement et routage

- **Decision**: projet Compose `cjd-staging` sur le même VPS ; son proxy (image `cjd-proxy`, `Caddyfile.staging`,
  `auto_https off`, port 80 interne) n'expose aucun port.
  - **Réseau** : `compose.yml` (production) déclare `networks: { staging-edge: { name: cjd-staging-edge } }` et y
    branche son proxy ; Compose le crée au `up -d` (constitution VIII : aucune commande préalable).
    `compose.staging.yml` le déclare `external: true` : la recette exige la production démarrée, jamais l'inverse.
  - **Bloc Caddy** : `infra/Caddyfile` se termine par `import caddy-sites/*.caddy` (motif sans correspondance =
    rien d'importé, sans erreur). Le dépôt livre `infra/caddy-sites/staging.caddy.disabled` ; l'activation copie ce
    fichier en `staging.caddy` (ignoré par git) et recharge Caddy. Le bloc : `basic_auth` (`STAGING_AUTH_USER`,
    `STAGING_AUTH_HASH` en bcrypt, obligatoires dès que le fichier est actif), `header X-Robots-Tag "noindex,
    nofollow"`, `reverse_proxy staging-proxy:80`. Sans fichier actif, la production n'a besoin d'aucune variable de
    recette ; recette arrêtée → 502 sur le seul sous-domaine.
  - **Routes communes** : les routes de l'application (limites de corps, `/media`, `/admin`, `/actuator` en 404,
    `site:4000`) passent dans un fragment `infra/routes.caddy`, importé par `Caddyfile` et `Caddyfile.staging` : pas
    de dérive entre les deux.
- **Rationale**: un seul port 443 ; certificat obtenu et renouvelé par le Caddy existant ; la production démarre
  identique avec ou sans recette ; la modification de la production est livrée par une version `X.Y.Z` normale.
- **Alternatives**: VPS distinct (écarté : même VPS confirmé par le développeur le 2026-12-14) ; Caddy de recette sur
  8443 (adresse non standard).

## R-04 Déploiement et retour arrière

- **Decision**: `infra/deploy-staging.sh <sha>|reset` : verrou `flock` propre à la recette ; `pull` ; migration avec
  la nouvelle image (`run --rm api migrate`) ; écriture de `STAGING_COMMIT=` dans `.env.staging` ; `up -d --wait`
  (3 min) ; en échec, retour au commit précédent sans restaurer la base, alerte par `ALERT_WEBHOOK_URL` (même canal
  que la SPEC 012). `-p cjd-staging` et `--env-file .env.staging` sont figés dans le script : il ne peut pas viser
  le projet de production. Logique commune avec `deploy.sh` extraite seulement si elle reste lisible ; sinon
  duplication assumée (deux scripts courts, testés séparément).
- **Rationale**: FR-004, FR-012, clarification du 2026-12-14 (N-1).
- **Alternatives**: paramétrer `deploy.sh` (risque de régression sur la production, validation `X.Y.Z` à assouplir).

## R-05 Accès SSH

- **Decision**: utilisateur `cjd-staging` sur le VPS, membre du groupe `docker`, clé dans `authorized_keys` avec
  `command="/opt/cjd/infra/deploy-staging.sh --from-ssh",restrict` ; secrets GitHub dans l'environnement
  `recette` (`STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS`, `DEPLOY_HOST`). Argument accepté : `^[0-9a-f]{40}$` ou
  `reset`.
- **Rationale**: une clé compromise ne permet que de déployer un commit de recette ou de la remettre à zéro.
- **Limite assumée**: le groupe `docker` permet en théorie d'agir sur les conteneurs de production ; seule la
  restriction `command=…,restrict` de la clé l'empêche (même limite que la clé de production, SPEC 012). Compte sans
  mot de passe (`passwd -l`), connexion par clé seulement ; à relire par `revue-securite`.

## R-06 Données et e-mail

- **Profil**: la garde de la SPEC 025 (FR-005) refuse le mode démonstration sous la configuration de production.
  La recette tourne donc sous `SPRING_PROFILES_ACTIVE=recette` ; `application-staging.yml` reprend les réglages
  de `prod` utiles (journaux JSON, clé d'aperçu obligatoire), et la garde de la SPEC 025 accepte le mode démo quand le profil `staging` est actif. Nom exact du réglage
  du mode démo : celui retenu par la SPEC 025 (supposé `CJD_DEMO_MODE`) ; à aligner à l'implémentation de la 025.
- **Comptes**: la SPEC 025 ne crée aucun compte. `.env.staging` porte `STAGING_ADMIN_EMAILS` (liste séparée par des
  espaces) ; après le premier démarrage et après chaque `reset`, `deploy-staging.sh` lance
  `run --rm api create-admin <email>` pour chacune (sans effet sur un compte existant, SPEC 012). Les liens de
  connexion arrivent dans Mailpit.
- **Decision**: mode démonstration actif dans `compose.staging.yml` ; SMTP vers `mailpit:1025`
  sans authentification ; interface Mailpit servie sous `/mailpit/` (`MP_WEBROOT=/mailpit/`) derrière le même mot de
  passe. Pas de serveur Stalwart, pas de `backup`, pas de `monitor` dans le projet de recette (FR-014).
- **Reset**: `down` puis suppression des seuls volumes `cjd-staging_pgdata` et `cjd-staging_media` (noms écrits en
  dur, vérifiés par préfixe `cjd-staging_`), puis `up --wait` : les migrations de démonstration rechargent les données.
- **Dépendance**: tant que la SPEC 025 n'est pas livrée, la recette démarre vide (structure seule).

## R-09 Ordre d'activation

DNS `recette.<domaine>` d'abord, puis version `X.Y.Z` portant les changements du Caddy et du réseau, puis réglages du
serveur, puis copie de `staging.caddy` : sans DNS, Caddy réessaierait sans fin d'obtenir le certificat.

## R-07 Page d'état

- **Decision**: `Caddyfile.staging` : `respond /__version "{$STAGING_COMMIT}"` (texte brut). Derrière le mot de passe
  (FR-006, FR-007). Le résumé du workflow affiche aussi le commit et la durée (SC-001).

## R-08 Ressources

- **Decision**: limites recette : api 768 Mo et 1 CPU (`-Xmx512m`), db 256 Mo et 0,5 CPU, site 256 Mo et 0,5 CPU,
  proxy et mailpit 64 Mo et 0,25 CPU (US2-6, SC-004) ;
  contrôle de la mémoire disponible avant activation (docs/runbooks/recette.md : `free -m` ≥ 1,5 Go
  disponibles avec la production en marche).
