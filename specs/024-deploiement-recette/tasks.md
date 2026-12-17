# Tasks: Déploiement automatique en recette à chaque fusion sur main

**Input**: `specs/024-deploiement-recette/` (plan.md, spec.md, research.md, data-model.md, contracts/commands.md, quickstart.md)

**Tests**: obligatoires (constitution IX, `qualite-revues.md` : un test par scénario d'acceptation). Scripts testés
par bats et par des scripts de pile, lancés dans le job `infra` de `.github/workflows/ci.yml` (shellcheck + `bats
infra/tests`). Exceptions manuelles assumées : US1-1 sur le vrai VPS, US2-4, US2-6 (quickstart).

**Organisation**: par user story (US1 et US2 en P1, US3 en P3).

## Phase 1: Setup

- [X] T001 Créer `infra/.env.staging.example` : `GHCR_COMPTE`, `DOMAINE`, `STAGING_COMMIT=` (vide), `STAGING_PREVIOUS=` (vide), `DB_PASSWORD`, `CJD_PREVIEW_SECRET`, `ALERT_WEBHOOK_URL`, `STAGING_ADMIN_EMAILS=` (adresses séparées par des espaces), chaque ligne commentée en français, aucune valeur réelle (R-04, R-06, data-model)
- [X] T002 Ajouter `infra/.env.staging` et `infra/caddy-sites/*.caddy` à `.gitignore` (à côté de `infra/.env`) ; vérifier `git check-ignore infra/.env.staging infra/caddy-sites/staging.caddy`
- [X] T003 [P] Ajouter à `infra/.env.example`, dans une section « SPEC 024 — seulement si infra/caddy-sites/staging.caddy est actif », `STAGING_AUTH_USER` et `STAGING_AUTH_HASH` (hash bcrypt produit par `caddy hash-password`, jamais le mot de passe en clair)

## Phase 2: Foundational (bloque toutes les stories)

- [X] T004 Extraire les routes de l'application du bloc `{$DOMAINE}` de `infra/Caddyfile` dans un fragment `infra/routes.caddy` (limites de corps, `/sitemap.xml`, `/robots.txt`, `/api/*`, `/actuator*` en 404, `/media/private/*` en 404, `/media/*`, `/admin*`, `site:4000`, `handle_errors`), importé par `import routes.caddy` ; monter `./routes.caddy:/etc/caddy/routes.caddy:ro` dans `infra/compose.yml` et `infra/compose.test.yml` ; `infra/tests/http-surface.sh` doit rester vert sans autre changement (R-03 « Routes communes »)
- [X] T005 Dans `infra/compose.yml` : déclarer `networks: { default: {}, staging-edge: { name: cjd-staging-edge } }` (PAS `external` : Compose le crée au `up -d`, constitution VIII) et y brancher le service `proxy` ; monter `./caddy-sites:/etc/caddy/caddy-sites:ro` ; passer `STAGING_AUTH_USER: ${STAGING_AUTH_USER:-}` et `STAGING_AUTH_HASH: ${STAGING_AUTH_HASH:-}` au proxy ; créer `infra/caddy-sites/.gitkeep` ; terminer `infra/Caddyfile` par `import caddy-sites/*.caddy` (R-03)
- [X] T006 Créer `infra/compose.staging.yml` (`name: cjd-staging`) : `proxy` (image `ghcr.io/${GHCR_COMPTE:?}/cjd-proxy:sha-${STAGING_COMMIT:?}`, sans `ports`, réseaux `default` + `staging-edge` (`name: cjd-staging-edge`, `external: true`) avec alias `staging-proxy`, montages `./Caddyfile.staging:/etc/caddy/Caddyfile:ro`, `./routes.caddy:/etc/caddy/routes.caddy:ro`, `media:/srv/media:ro`, env `STAGING_COMMIT`) ; `site` (`SITE_URL: https://recette.${DOMAINE}`, `NG_ALLOWED_HOSTS: recette.${DOMAINE}`, healthcheck avec `--header "Host: recette.${DOMAINE}"`) ; `api` (`SPRING_PROFILES_ACTIVE: staging`, mode démonstration de la SPEC 025 actif, SMTP `mailpit:1025`, `CJD_SMTP_AUTH: "false"`, `CJD_SMTP_STARTTLS: "false"`, `CJD_SITE_URL`/`CJD_ADMIN_URL` sur `https://recette.${DOMAINE}`, `JAVA_TOOL_OPTIONS: -Xmx512m`, volume `media`) ; `db` (postgres:18.6, volume `pgdata`) ; `mailpit` (même image figée que `infra/compose.dev.yml`, `MP_WEBROOT: /mailpit/`) ; limites `deploy.resources.limits` : api 768M / 1.0 CPU, db 256M / 0.5, site 256M / 0.5, proxy 64M / 0.25, mailpit 64M / 0.25 (US2-6, SC-004) ; aucun service `backup`, `restore`, `monitor`, `mail` (FR-011, FR-014)
- [X] T007 Créer `infra/Caddyfile.staging` : options globales `auto_https off` ; site `:80` ; `respond /__version "{$STAGING_COMMIT}" 200` ; `handle /mailpit/* { reverse_proxy mailpit:8025 }` ; puis `import routes.caddy` (R-03, R-07)
- [X] T008 Créer `api/src/main/resources/application-staging.yml` reprenant les réglages de `prod` de `application.yml` (journaux JSON, clé d'aperçu obligatoire, `server.shutdown: graceful`) ; adapter la garde « jamais en production » de la SPEC 025 pour accepter le mode démonstration quand le profil `staging` est actif et le refuser sous `prod` ; test JUnit `demoModeAllowedUnderRecetteProfile()` et `demoModeRefusedUnderProdProfile()` ; si la SPEC 025 n'est pas encore implémentée, ne créer que le fichier de profil et ajouter cette exigence à `specs/025-donnees-demo-flyway/spec.md` (Dependencies) (R-06)
- [X] T009 Étendre `infra/tests/check-pinned-images.sh` à `infra/compose.staging.yml` ; étendre `infra/tests/stack-required-vars.sh` : `docker compose -f infra/compose.staging.yml config` sans `STAGING_COMMIT` échoue en nommant la variable ; `docker compose -f infra/compose.yml config` réussit SANS aucune variable `STAGING_*` (D1, I1)
- [X] T010 Ajouter à `infra/tests/http-surface.sh` (pile de test) : la production démarre et répond normalement sans `infra/caddy-sites/staging.caddy` et sans variable `STAGING_*`, et sans que le réseau `cjd-staging-edge` existe avant le `up` (constitution VIII)

**Checkpoint**: production inchangée et verte ; `docker compose -p cjd-staging -f infra/compose.staging.yml --env-file infra/.env.staging.example config` passe (valeurs de test).

## Phase 3: User Story 1 — Chaque fusion sur main part en recette (P1) 🎯 MVP

**Goal**: après une CI verte sur `main`, la recette sert le commit en ≤ 10 min, sans geste ; échec → retour au dernier commit sain + alerte.
**Independent Test**: fusionner un changement visible ; `/__version` renvoie le SHA fusionné.

### Tests US1

- [X] T011 [P] [US1] Écrire `infra/tests/deploy-staging.bats` sur le modèle de `infra/tests/deploy.bats` (faux `docker` et faux `curl` dans le `PATH`) : argument invalide → code 1 (ni `^[0-9a-f]{40}$`, ni `reset`) ; `--from-ssh` lit `SSH_ORIGINAL_COMMAND` ; déploiement réussi → `DEPLOY OK <sha> en N s`, `STAGING_PREVIOUS` = ancien `STAGING_COMMIT` ; premier déploiement (base vide) → `create-admin` lancé pour chaque adresse de `STAGING_ADMIN_EMAILS` ; migration en échec → `STAGING_COMMIT` inchangé, code 2, alerte (US1-4) ; `up --wait` en échec → retour à `STAGING_PREVIOUS` sans opération sur la base, code 2, alerte (FR-004) ; verrou pris → code 2, aucun appel `docker` (US1-3) ; toutes les commandes journalisées contiennent `-p cjd-staging` et `--env-file` vers `.env.staging`, aucune ne vise `infra/compose.yml` ni ne redémarre un conteneur hors projet `cjd-staging` (FR-012)
- [X] T012 [P] [US1] Écrire `infra/tests/staging-workflow.sh` (avec `yq`) sur `.github/workflows/staging.yml` : déclencheur unique `workflow_run` sur `CI`, `types: [completed]`, `branches: [main]` (US1-5) ; condition du premier job sur `conclusion == 'success'` et `event == 'push'` (FR-002) ; présence du filtre de fichiers `docs/**`, `specs/**`, `**/*.md`, `.claude/**` (FR-015) ; `concurrency.group == "recette"`, `cancel-in-progress == false` (FR-003) ; aucune étiquette d'image au format `^[0-9]+\.[0-9]+\.[0-9]+$` (FR-005) ; l'ajouter au job `infra` de `.github/workflows/ci.yml`

### Implémentation US1

- [X] T013 [US1] Écrire `infra/deploy-staging.sh` selon `contracts/commands.md` : `set -euo pipefail` ; arguments `<sha40>` | `reset` | `--from-ssh` ; variables de test `CJD_STAGING_ENV_FILE` (défaut `infra/.env.staging`), `CJD_STAGING_DEPLOY_DIR` (défaut `infra/.deploy-staging`), `CJD_WAIT_TIMEOUT` (180) ; `compose()` figée à `docker compose -p cjd-staging -f "$infra/compose.staging.yml" --env-file "$env_file"` ; étapes : `flock -n` → `pull` → `up -d --wait db` → `compose run --rm --no-deps api migrate` (avec le nouveau commit) → réécriture de `STAGING_PREVIOUS=` puis `STAGING_COMMIT=` → `up -d --wait --wait-timeout` → si la base était vide avant migration, `run --rm api create-admin <email>` pour chaque adresse de `STAGING_ADMIN_EMAILS` → `DEPLOY OK` ; en échec, retour à l'ancien commit sans toucher la base et `fail()` qui appelle `ALERT_WEBHOOK_URL` avec `msg=DEPLOY FAILED <sha> à l'étape <étape>, version en service : <sha>` (FR-004, R-04, R-06) ; rendre T011 vert
- [X] T014 [US1] Créer `.github/workflows/staging.yml` : `on.workflow_run: { workflows: [CI], types: [completed], branches: [main] }` ; `permissions: contents: read` ; `concurrency: { group: staging, cancel-in-progress: false }` ; job `gate` (`if: conclusion == 'success' && event == 'push'`, checkout de `head_sha` avec `fetch-depth: 2`, `git diff --name-only HEAD^ HEAD` filtré sur `docs/**`, `specs/**`, `**/*.md`, `.claude/**` → sortie `deploy=true|false`, vérification `git merge-base --is-ancestor` sur `origin/main`) ; job `images` (`packages: write`, registre en minuscules comme `release.yml`, `cjd-api`, `cjd-site` (target `site`), `cjd-proxy` (target `proxy`), seule étiquette `sha-<head_sha>`) ; job `deploy` (`environment: staging`, secrets `DEPLOY_HOST`, `STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS`, `ssh ... "cjd-staging@$DEPLOY_HOST" "<head_sha>"`, résumé : commit, durée fin de CI (`workflow_run.updated_at`) → `DEPLOY OK`, avertissement au-delà de 10 min (SC-001)) ; rendre T012 vert
- [X] T015 [US1] Ajouter au job `images` de `.github/workflows/staging.yml` la purge des versions GHCR `sha-*` de plus de 30 jours pour `cjd-api`, `cjd-site`, `cjd-proxy` (`actions/delete-package-versions`, `ignore-versions: '^[0-9]+\.[0-9]+\.[0-9]+$'`) (R-02)

**Checkpoint**: `bats infra/tests/deploy-staging.bats` et `infra/tests/staging-workflow.sh` verts.

## Phase 4: User Story 2 — La recette est isolée de la production (P1)

**Goal**: accès par mot de passe, noindex, e-mails capturés, données de démo seulement, aucun partage avec la production.
**Independent Test**: sans identifiants → 401 ; lien magique → message dans Mailpit ; aucune donnée réelle.

### Tests US2

- [X] T016 [P] [US2] Écrire `infra/tests/staging-isolation.sh` (statique) : comparer `docker compose -f infra/compose.yml config --format json` et celui de `infra/compose.staging.yml` (fichiers `.example`) : aucun volume commun, aucun nom de projet commun, aucun port publié par la recette, aucun `env_file`/variable lus depuis `infra/.env`, aucun service `backup`/`restore`/`monitor`/`mail` côté recette, SMTP de l'API recette = `mailpit`, profil de l'API recette = `recette` et jamais `prod`, mode démonstration actif, URL de base de données = `db` du projet recette, limites CPU et mémoire présentes sur chaque service de recette (US2-3, US2-4, US2-5, FR-009, FR-010, FR-011, FR-014, SC-004) ; l'ajouter au job `infra` de `.github/workflows/ci.yml`
- [X] T017 [P] [US2] Écrire `infra/tests/staging-http.sh` sur le modèle de `infra/tests/http-surface.sh`, sur la pile de test avec `infra/caddy-sites/staging.caddy` copié depuis `.disabled`, des identifiants de test et une pile `cjd-staging` démarrée : sans identifiants → 401 + `WWW-Authenticate: Basic` (US2-1, FR-007) ; avec identifiants → `X-Robots-Tag: noindex, nofollow` sur `/fr`, `/admin/`, `/__version` (US2-2, FR-008) ; `/__version` = commit de test (FR-006) ; `/actuator/health` → 404 ; le domaine principal ne porte pas `X-Robots-Tag` ; le fichier retiré, la production redémarre sans erreur
- [X] T018 [P] [US2] Étendre `infra/tests/staging-http.sh` : demander un lien magique pour une adresse de `STAGING_ADMIN_EMAILS` (compte créé par `create-admin`), puis lire `/mailpit/api/v1/messages` et vérifier que le message y est (US2-3, SC-003)

### Implémentation US2

- [X] T019 [US2] Créer `infra/caddy-sites/staging.caddy.disabled` : bloc `recette.{$DOMAINE}` avec `import entetes`, `header X-Robots-Tag "noindex, nofollow"`, `basic_auth { {$STAGING_AUTH_USER} {$STAGING_AUTH_HASH} }`, `reverse_proxy staging-proxy:80` ; en tête, commentaire : « SPEC 024 — copier en staging.caddy pour activer ; STAGING_AUTH_USER et STAGING_AUTH_HASH deviennent alors obligatoires » (R-03, FR-007, FR-008)
- [X] T020 [US2] Rendre T016, T017, T018 verts ; vérifier que `infra/tests/http-surface.sh` (production) reste vert

**Checkpoint**: tests d'isolement et de surface HTTP verts ; production inchangée sans fichier `staging.caddy`.

## Phase 5: User Story 3 — Remettre la recette à zéro (P3)

**Goal**: d'un geste, base et médias de recette vidés puis rechargés par les migrations de démonstration (SPEC 025), comptes recréés.
**Independent Test**: modifier un contenu, lancer « Recette — remise à zéro », le contenu de démo revient et la connexion marche.

- [X] T021 [P] [US3] Ajouter à `infra/tests/deploy-staging.bats` : `reset` → `down`, suppression des seuls volumes `cjd-staging_pgdata` et `cjd-staging_media` (aucun `docker volume rm` sans le préfixe `cjd-staging_`), `up -d --wait` sur `STAGING_COMMIT` inchangé, `create-admin` pour chaque adresse de `STAGING_ADMIN_EMAILS`, sortie `RESET OK <sha>` ; `reset` sans `STAGING_COMMIT` → code 2 (US3-1)
- [X] T022 [US3] Implémenter `reset` dans `infra/deploy-staging.sh` (même verrou que le déploiement, garde de préfixe `cjd-staging_` avant toute suppression, création des comptes) ; rendre T021 vert
- [X] T023 [US3] Créer `.github/workflows/staging-reset.yml` : `on: workflow_dispatch`, `concurrency: { group: staging, cancel-in-progress: false }`, `environment: staging`, même étape SSH avec l'argument `reset`, résumé avec la sortie `RESET OK` ; l'ajouter aux vérifications de `infra/tests/staging-workflow.sh`

## Phase 6: Polish & transverse

- [X] T024 [P] Écrire `docs/runbooks/recette.md` dans cet ordre (R-09) : 1) DNS `recette.<domaine>` ; 2) version `X.Y.Z` portant T004, T005 en service ; 3) utilisateur `cjd-staging` (groupe `docker`, `passwd -l`), `authorized_keys` avec `command="/opt/cjd/infra/deploy-staging.sh --from-ssh",restrict` ; 4) `infra/.env.staging` depuis l'exemple ; 5) `STAGING_AUTH_USER`/`STAGING_AUTH_HASH` (`caddy hash-password`) dans `infra/.env`, puis `cp infra/caddy-sites/staging.caddy.disabled infra/caddy-sites/staging.caddy` et rechargement de Caddy ; 6) environnement GitHub `recette` et ses 3 secrets ; contrôle mémoire `free -m` ≥ 1,5 Go disponibles avec la production en marche (sinon réduire les limites de recette avant activation) ; désactivation (supprimer `staging.caddy`, `docker compose -p cjd-staging down`) ; limite assumée du groupe `docker` (R-05)
- [X] T025 [P] Mettre à jour `docs/exploitation.md` (lien vers le runbook, recette hors sauvegarde et supervision, FR-014) et le tableau §14 « Recette » de `docs/reference/specification-technique-cjd.md` (données de démo SPEC 025, Mailpit, mot de passe Caddy, renvoi à la SPEC 024)
- [X] T026 [P] Ajouter à `.claude/rules/infra-securite.md` : la clé et le serveur de recette suivent les mêmes règles de confirmation que la production (même VPS)
- [X] T027 Lancer `shellcheck -x infra/*.sh infra/tests/*.sh`, `bats infra/tests`, `infra/tests/check-pinned-images.sh`, `infra/tests/stack-required-vars.sh`, `infra/tests/staging-isolation.sh`, `infra/tests/staging-workflow.sh`, `infra/tests/http-surface.sh`, et `cd api && ./mvnw verify` (T008) ; tout vert
- [X] T028 Revues `revue-spec` et `revue-securite` sur le diff (relire la limite du groupe `docker`, R-05) ; `revue-a11y-rtl` et `verification-maquette` non requises (rien dans `web/`) ; corriger les points bloquants

## Dependencies & Execution Order

- Setup (T001–T003) → Foundational (T004–T010) → US1, US2 (indépendantes entre elles) → US3 (réutilise `deploy-staging.sh`).
- T004 avant T005, T006, T007 (fragment `routes.caddy`). T008 dépend de l'état de la SPEC 025.
- Dans chaque story : tests d'abord (rouges), puis implémentation.
- Activation réelle (hors dépôt) : ordre de `docs/runbooks/recette.md`. Tant que la SPEC 025 n'est pas livrée, la recette démarre vide. Tant que la CI de `main` est rouge, rien n'arrive en recette.

## Parallel Opportunities

- T003 avec T001/T002 ; T008 en parallèle de T004–T007 (fichiers `api/`).
- US1 : T011 ∥ T012. US2 : T016 ∥ T017 ∥ T018. Phases 3 et 4 en parallèle après la Phase 2.
- Polish : T024 ∥ T025 ∥ T026.

## Implementation Strategy

1. MVP = Phases 1, 2, 3 : déploiement automatique fonctionnel, sous-domaine non activé (accès par tunnel SSH).
2. Phase 4 avant toute activation de `staging.caddy` : aucun accès sans isolement.
3. Phase 5 ensuite ; Phase 6 avant la PR.

## Notes d'implémentation (2026-12-14)

- **T008 (partiel)** : profil `staging` et clé d'aperçu obligatoire faits et testés ; le mode démonstration (SPEC 025) n'existe
  pas encore : ses deux tests restent à écrire avec la 025 (exigence ajoutée à sa spec). Nom `CJD_DEMO_MODE` à aligner.
- **T010** : couvert par `caddy-validate.sh`, `staging-http.sh` et `stack-required-vars.sh` plutôt que par `http-surface.sh`
  (qui exige toute la pile construite).
- **T015** : purge par `gh api` (job `purge`), l'action `delete-package-versions` ne filtrant pas par étiquette ni par âge.
- **T017** : test autonome (Caddy et Mailpit réels, sans construire l'application), lancé dans la CI.
- **T018 (partiel)** : capture d'un e-mail vérifiée à travers la chaîne ; le lien magique de bout en bout reste manuel
  (quickstart), il faut l'API, la base et la SPEC 025.

### Changements issus des revues (priment sur le texte des tâches ci-dessus)

- `STAGING_COMMIT` et `STAGING_PREVIOUS` vivent dans `infra/.deploy-staging/version.env` (second `--env-file`), plus dans
  `.env.staging`.
- Décision de déploiement par rapport au dernier commit réellement déployé (déploiement GitHub `staging-version`) ; la
  file `concurrency` est posée sur les jobs `deploy` et `reset`. Limite : si deux CI finissent dans le désordre pendant
  qu'un déploiement est en cours, le commit le plus récent peut attendre la fusion suivante.
- Job `alert` pour les échecs avant le serveur (secret `STAGING_ALERT_WEBHOOK_URL`).
- **Écart à FR-001** : les fichiers Compose, Caddy et le script sont lus dans `/opt/cjd`, mis à jour à la main.

### Tâches restantes (2026-12-17)

- **T008 (fini)** : la SPEC 025 est livrée. Le profil `staging` est une section de `application.yml` (journaux JSON ; arrêt
  `graceful` commun à tous les profils) plutôt qu'un fichier `application-staging.yml`. La garde est `DemoModeGuard` :
  `allowsDemoModeUnderStagingAndDev()` et `refusesDemoModeUnderProd()` (`DemoModeGuardTests`) tiennent lieu des deux
  tests nommés ici ; clé d'aperçu obligatoire sous `staging` : `PreviewTokenTests`.
- **T018 (fini)** : `StagingMailCaptureTests` (API sous le profil `staging`, réglages SMTP de `compose.staging.yml`) :
  compte créé par `create-admin`, lien magique demandé, message capturé par Mailpit avec un lien vers
  `recette.<domaine>`. Le passage par Caddy (`/mailpit/`) reste vérifié par `staging-http.sh` ; la chaîne complète sur
  le vrai VPS reste manuelle (quickstart).
- **T027** : verts en local : `./mvnw verify`, shellcheck (image `koalaman/shellcheck:stable`, deux avertissements
  corrigés : SC2016 dans `check-pinned-images.sh`, SC2337 dans `deploy-broken-migration.sh`), `bats infra/tests` (31),
  `check-pinned-images.sh`, `stack-required-vars.sh`, `staging-isolation.sh`, `staging-workflow.sh`.
  `http-surface.sh` (pile complète construite) et `staging-http.sh` : vérifiés par le job `infra` de la CI.
- **T028** : `revue-spec` et `revue-securite` sans point bloquant. Suites données : tableau des tests de `quickstart.md`
  (US2-3) ; `docs/runbooks/recette.md` : portée d'une clé de CI volée (`reset` compris) et contrôle périodique des
  clés de `cjd-staging` sans restriction `command=`. Limite du groupe `docker` (R-05) jugée acceptable et documentée.
