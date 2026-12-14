# Tasks: Déploiement automatique en recette à chaque fusion sur main

**Input**: `specs/024-deploiement-recette/` (plan.md, spec.md, research.md, data-model.md, contracts/commands.md, quickstart.md)

**Tests**: obligatoires (constitution IX, `qualite-revues.md` : un test par scénario d'acceptation). Scripts testés
par bats et par des scripts de pile, lancés dans le job `infra` de `.github/workflows/ci.yml` (shellcheck + `bats
infra/tests`).

**Organisation**: par user story (US1 et US2 en P1, US3 en P3).

## Phase 1: Setup

- [ ] T001 Créer `infra/.env.recette.example` : `GHCR_COMPTE`, `DOMAINE`, `RECETTE_COMMIT=` (vide), `RECETTE_PREVIOUS=` (vide), `DB_PASSWORD`, `CJD_PREVIEW_SECRET`, `ALERT_WEBHOOK_URL`, chaque ligne commentée en français, aucune valeur réelle (R-04, R-06, data-model « Environnement de recette »)
- [ ] T002 Ajouter `infra/.env.recette` à `.gitignore` (à côté de `infra/.env`) et vérifier `git check-ignore infra/.env.recette`
- [ ] T003 [P] Ajouter `RECETTE_AUTH_USER` et `RECETTE_AUTH_HASH` (hash bcrypt produit par `caddy hash-password`, jamais le mot de passe en clair) à `infra/.env.example`, commentés « SPEC 024 : accès à recette.<domaine> »

## Phase 2: Foundational (bloque toutes les stories)

- [ ] T004 Créer `infra/compose.recette.yml` (projet `name: cjd-recette`) avec les services `proxy` (image `ghcr.io/${GHCR_COMPTE}/cjd-proxy:sha-${RECETTE_COMMIT:?}`, sans `ports`, réseaux `default` + `cjd-recette-edge` avec alias `recette-proxy`), `site`, `api`, `db` (postgres:18.6), `mailpit` (image figée, même version que `infra/compose.dev.yml`, `MP_WEBROOT=/mailpit/`) ; API : `SPRING_PROFILES_ACTIVE: prod`, `CJD_DEMO_MODE: "true"`, SMTP `mailpit:1025` avec `CJD_SMTP_AUTH: "false"` et `CJD_SMTP_STARTTLS: "false"`, `CJD_SITE_URL`/`CJD_ADMIN_URL` sur `https://recette.${DOMAINE}` ; limites mémoire api 768M, db 256M, site 256M, mailpit 64M ; volumes `pgdata`, `media` seulement ; aucun service `backup`, `restore`, `monitor`, `mail` (FR-011, FR-014, R-06, R-08) ; réseau externe `cjd-recette-edge` (`external: true`)
- [ ] T005 Créer `infra/Caddyfile.recette` : `auto_https off`, site `:80`, en-têtes de sécurité réutilisés de `infra/Caddyfile` (`X-Content-Type-Options`, `Referrer-Policy`, `-Server`), `respond /__version "{$RECETTE_COMMIT}" 200`, `handle /mailpit/* { reverse_proxy mailpit:8025 }`, `handle /actuator* { respond 404 }`, puis mêmes routes que la production pour `/api/*`, `/media/*` (et `/media/private/*` en 404), `/admin*`, le reste vers `site:4000` ; monté en lecture seule par `infra/compose.recette.yml` (R-03, R-07)
- [ ] T006 Étendre `infra/tests/check-pinned-images.sh` pour contrôler aussi `infra/compose.recette.yml` (images tierces figées) ; étendre `infra/tests/stack-required-vars.sh` pour vérifier que `docker compose -f infra/compose.recette.yml config` sans `RECETTE_COMMIT` échoue en nommant la variable

**Checkpoint**: `docker compose -p cjd-recette -f infra/compose.recette.yml --env-file infra/.env.recette.example config` passe (avec valeurs de test).

## Phase 3: User Story 1 — Chaque fusion sur main part en recette (P1) 🎯 MVP

**Goal**: une fusion sur `main` aux tests verts est servie en recette en ≤ 15 min, sans geste ; échec → retour au dernier commit sain + alerte.
**Independent Test**: fusionner un changement visible ; `/__version` renvoie le SHA fusionné.

### Tests US1

- [ ] T007 [P] [US1] Écrire `infra/tests/deploy-recette.bats` sur le modèle de `infra/tests/deploy.bats` (faux `docker` et faux `curl` dans le `PATH`) : argument invalide → code 1 (« ni 40 hexadécimaux `^[0-9a-f]{40}$`, ni `reset` ») ; `--from-ssh` lit `SSH_ORIGINAL_COMMAND` ; déploiement réussi → `DEPLOY OK <sha> en N s`, `RECETTE_PREVIOUS` = ancien `RECETTE_COMMIT` ; migration en échec → `RECETTE_COMMIT` inchangé, code 2, alerte appelée ; `up --wait` en échec → retour à `RECETTE_PREVIOUS`, code 2, alerte (US1-2 côté serveur, US1-4, FR-004) ; verrou déjà pris → code 2, aucun appel `docker` (US1-3) ; toutes les commandes `docker compose` journalisées par le faux `docker` contiennent `-p cjd-recette` et `--env-file` vers `.env.recette` (FR-012)
- [ ] T008 [P] [US1] Écrire `infra/tests/recette-workflow.sh` : avec `yq`, vérifier dans `.github/workflows/recette.yml` que `on` ne contient que `push.branches == ["main"]` (pas de `pull_request`, US1-5), que `paths-ignore` contient `docs/**`, `specs/**`, `**/*.md`, `.claude/**` (FR-015), que `concurrency.group == "recette"` et `cancel-in-progress == false` (FR-003), que `deploy` dépend de `images` qui dépend de `ci` (FR-002), et qu'aucune étiquette d'image ne correspond à `^[0-9]+\.[0-9]+\.[0-9]+$` (FR-005) ; l'ajouter au job `infra` de `.github/workflows/ci.yml`

### Implémentation US1

- [ ] T009 [US1] Écrire `infra/deploy-recette.sh` selon `contracts/commands.md` : `set -euo pipefail` ; arguments `<sha40>` | `reset` | `--from-ssh` ; variables de test `CJD_RECETTE_ENV_FILE` (défaut `infra/.env.recette`), `CJD_RECETTE_DEPLOY_DIR` (défaut `infra/.deploy-recette`), `CJD_WAIT_TIMEOUT` (180) ; fonction `compose()` figée à `docker compose -p cjd-recette -f "$infra/compose.recette.yml" --env-file "$env_file"` ; étapes : `flock -n` → `pull` → `up -d --wait db` → `RECETTE_COMMIT=<sha> compose run --rm --no-deps api migrate` → réécriture de `RECETTE_PREVIOUS=` puis `RECETTE_COMMIT=` → `up -d --wait --wait-timeout` → `DEPLOY OK` ; sinon retour à l'ancien commit sans toucher la base et `fail()` qui appelle `ALERT_WEBHOOK_URL` avec `msg=DEPLOY FAILED <sha> à l'étape <étape>, version en service : <sha>` (FR-004, R-04) ; rendre T007 vert
- [ ] T010 [US1] Créer `.github/workflows/recette.yml` : `on.push.branches: [main]` + `paths-ignore` (T008) ; `permissions: contents: read` ; `concurrency: { group: recette, cancel-in-progress: false }` ; job `ci` (`uses: ./.github/workflows/ci.yml`) ; job `images` (`packages: write`, registre en minuscules comme `release.yml`, construction de `cjd-api`, `cjd-site` (target `site`), `cjd-proxy` (target `proxy`) avec la seule étiquette `sha-${{ github.sha }}`) ; job `deploy` (`environment: recette`, secrets `DEPLOY_HOST`, `RECETTE_SSH_KEY`, `RECETTE_KNOWN_HOSTS`, `ssh ... "cjd-recette@$DEPLOY_HOST" "$GITHUB_SHA"`, résumé du workflow avec commit, durée fusion → `DEPLOY OK` et avertissement au-delà de 15 min (SC-001)) ; rendre T008 vert
- [ ] T011 [US1] Ajouter au job `images` de `.github/workflows/recette.yml` la purge des versions GHCR `sha-*` de plus de 30 jours pour `cjd-api`, `cjd-site`, `cjd-proxy` (`actions/delete-package-versions`, jamais une étiquette `X.Y.Z` : filtre `ignore-versions: '^[0-9]+\.[0-9]+\.[0-9]+$'`) (R-02)

**Checkpoint**: `bats infra/tests/deploy-recette.bats` et `infra/tests/recette-workflow.sh` verts.

## Phase 4: User Story 2 — La recette est isolée de la production (P1)

**Goal**: accès par mot de passe, noindex, e-mails capturés, données de démo seulement, aucun partage avec la production.
**Independent Test**: sans identifiants → 401 ; lien magique → message dans Mailpit ; aucune donnée réelle.

### Tests US2

- [ ] T012 [P] [US2] Écrire `infra/tests/recette-isolation.sh` (statique, sans réseau) : comparer `docker compose -f infra/compose.yml config --format json` et celui de `infra/compose.recette.yml` (avec les fichiers `.example`) : aucun nom de volume commun, aucun `name` de projet commun, aucun port publié par la recette, aucune variable `DB_PASSWORD`/`CJD_PREVIEW_SECRET` lue depuis `infra/.env`, aucun service `backup`/`restore`/`monitor`/`mail` côté recette, SMTP de l'API recette = `mailpit` (US2-3, US2-5, FR-009, FR-011, FR-014) ; l'ajouter au job `infra` de `.github/workflows/ci.yml`
- [ ] T013 [P] [US2] Écrire `infra/tests/recette-http.sh` sur le modèle de `infra/tests/http-surface.sh`, exécuté sur la pile de test (`infra/compose.test.yml`) avec un proxy de production portant le bloc recette et un `recette-proxy` factice : sans identifiants → 401 + `WWW-Authenticate: Basic` (US2-1, FR-007) ; avec identifiants → `X-Robots-Tag: noindex, nofollow` sur `/fr`, `/admin/`, `/__version` (US2-2, FR-008) ; `/__version` = commit de test (FR-006) ; `/actuator/health` → 404 ; le domaine principal ne porte pas `X-Robots-Tag`
- [ ] T014 [P] [US2] Étendre `infra/tests/recette-http.sh` : demander un lien magique à l'API recette pour une adresse de test, puis lire `/mailpit/api/v1/messages` et vérifier que le message y est (US2-3, SC-003)

### Implémentation US2

- [ ] T015 [US2] Ajouter à `infra/Caddyfile` un bloc `recette.{$DOMAINE}` : `import entetes`, `header X-Robots-Tag "noindex, nofollow"`, `basic_auth { {$RECETTE_AUTH_USER} {$RECETTE_AUTH_HASH} }`, `reverse_proxy recette-proxy:80` ; commentaire « SPEC 024 : seul lien entre production et recette » (R-03, FR-007, FR-008)
- [ ] T016 [US2] Dans `infra/compose.yml` : le service `proxy` reçoit `RECETTE_AUTH_USER` et `RECETTE_AUTH_HASH` (optionnels, `${…:-}` ; bloc inerte si la recette n'existe pas) et rejoint le réseau externe `cjd-recette-edge` ; déclarer `networks: { default: {}, cjd-recette-edge: { external: true } }` ; vérifier que `infra/tests/test-stack.sh` crée le réseau avant `up` (`docker network create cjd-recette-edge || true`) (FR-012 : changement livré une fois par une version `X.Y.Z`)
- [ ] T017 [US2] Rendre T012, T013, T014 verts ; vérifier que `infra/tests/http-surface.sh` (production) reste vert

**Checkpoint**: tests d'isolement et de surface HTTP verts ; production inchangée hors bloc Caddy.

## Phase 5: User Story 3 — Remettre la recette à zéro (P3)

**Goal**: d'un geste, base et médias de recette vidés puis rechargés par les migrations de démonstration (SPEC 025).
**Independent Test**: modifier un contenu, lancer « Recette — remise à zéro », le contenu de démo revient.

- [ ] T018 [P] [US3] Ajouter à `infra/tests/deploy-recette.bats` : `reset` → `down`, suppression des seuls volumes `cjd-recette_pgdata` et `cjd-recette_media` (aucun `docker volume rm` sans le préfixe `cjd-recette_`), `up -d --wait` sur `RECETTE_COMMIT` inchangé, sortie `RESET OK <sha>` ; `reset` sans `RECETTE_COMMIT` → code 2 (US3-1)
- [ ] T019 [US3] Implémenter `reset` dans `infra/deploy-recette.sh` (même verrou que le déploiement, garde de préfixe `cjd-recette_` avant toute suppression) ; rendre T018 vert
- [ ] T020 [US3] Créer `.github/workflows/recette-reset.yml` : `on: workflow_dispatch`, `concurrency: { group: recette, cancel-in-progress: false }` (partagé avec `recette.yml`), `environment: recette`, même étape SSH avec l'argument `reset`, résumé du workflow avec la sortie `RESET OK` ; l'ajouter aux vérifications de `infra/tests/recette-workflow.sh`

## Phase 6: Polish & transverse

- [ ] T021 [P] Écrire `docs/runbooks/recette.md` : DNS `recette.<domaine>` ; `docker network create cjd-recette-edge` ; utilisateur `cjd-recette` (groupe `docker`), `authorized_keys` avec `command="/opt/cjd/infra/deploy-recette.sh --from-ssh",restrict` ; `infra/.env.recette` depuis l'exemple ; `caddy hash-password` ; environnement GitHub `recette` et ses 3 secrets ; contrôle mémoire `free -m` ≥ 1,5 Go disponibles avec la production en marche (`[À CONFIRMER]`) ; arrêt de la recette (`docker compose -p cjd-recette down`) ; ordre d'activation : version `X.Y.Z` portant T015/T016 d'abord
- [ ] T022 [P] Mettre à jour `docs/exploitation.md` (lien vers le runbook, recette hors sauvegarde et supervision, FR-014) et le tableau §14 « Recette » de `docs/reference/specification-technique-cjd.md` (données de démo SPEC 025, Mailpit, mot de passe Caddy ; renvoi à la SPEC 024)
- [ ] T023 [P] Ajouter à `.claude/rules/infra-securite.md` : la clé et le serveur de recette suivent les mêmes règles de confirmation que la production (même VPS)
- [ ] T024 Lancer `shellcheck -x infra/*.sh infra/tests/*.sh`, `bats infra/tests`, `infra/tests/check-pinned-images.sh`, `infra/tests/stack-required-vars.sh`, `infra/tests/recette-isolation.sh`, `infra/tests/recette-workflow.sh` ; tout vert
- [ ] T025 Revues `revue-spec` et `revue-securite` sur le diff (pas de `web/` : ni `revue-a11y-rtl` ni `verification-maquette` requis sauf si le diff touche `web/`) ; corriger les points bloquants

## Dependencies & Execution Order

- Setup (T001–T003) → Foundational (T004–T006) → US1, US2 (indépendantes entre elles) → US3 (réutilise `deploy-recette.sh` de US1).
- Dans chaque story : tests d'abord (rouges), puis implémentation.
- Activation réelle (hors dépôt, `docs/runbooks/recette.md`) : version `X.Y.Z` portant T015/T016 → réglages serveur → première fusion. Tant que la SPEC 025 n'est pas livrée, la recette démarre vide.

## Parallel Opportunities

- T003 avec T001/T002.
- US1 : T007 ∥ T008. US2 : T012 ∥ T013 ∥ T014. Phases 3 et 4 en parallèle après la Phase 2.
- Polish : T021 ∥ T022 ∥ T023.

## Implementation Strategy

1. MVP = Phases 1, 2, 3 : déploiement automatique fonctionnel (sans exposition publique, accessible par tunnel SSH).
2. Phase 4 avant toute ouverture de `recette.<domaine>` : aucun accès sans isolement.
3. Phase 5 ensuite ; Phase 6 avant la PR.
