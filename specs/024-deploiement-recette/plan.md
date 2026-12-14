# Implementation Plan: Déploiement automatique en recette à chaque fusion sur main

**Branch**: `024-deploiement-recette` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/024-deploiement-recette/spec.md`

## Summary

Chaque commit de `main` (hors docs/specs) lance la CI existante, puis publie trois images étiquetées `sha-<commit>`
(jamais `X.Y.Z`), puis appelle sur le VPS un script `infra/deploy-recette.sh` par une clé SSH restreinte à ce script.
La recette est un second projet Docker Compose (`cjd-recette`, fichier `infra/compose.recette.yml`, variables
`infra/.env.recette`) : sa base, ses médias, son Mailpit, son proxy interne, sans port publié. Le Caddy de production
reçoit une fois pour toutes un bloc `recette.{$DOMAINE}` (mot de passe, `X-Robots-Tag: noindex`) qui relaie vers le
proxy de recette par un réseau Docker partagé. Les données viennent du mode démonstration de la SPEC 025. Le script
reprend la logique de `infra/deploy.sh` (verrou, migration avec la nouvelle image, `up --wait`, retour au dernier
commit sain, alerte) sans toucher aux services de production. Remise à zéro : workflow manuel, même clé, argument
`reset`.

## Technical Context

**Language/Version**: Bash (scripts d'infra), YAML (GitHub Actions, Docker Compose), Caddyfile ; aucun code Java ni
Angular nouveau.
**Primary Dependencies**: GitHub Actions (`ci.yml` réutilisé par `workflow_call`), GHCR, Docker Compose, Caddy 2
(`basic_auth`), Mailpit (image figée en `axllent/mailpit:v1.x`, déjà utilisée par `compose.dev.yml`).
**Storage**: PostgreSQL 18 propre à la recette (volume `cjd-recette_pgdata`), volume médias propre ; aucun lien avec
les volumes de production.
**Testing**: bats (`infra/tests/deploy-recette.bats`, sur le modèle de `deploy.bats`), scripts de pile de test
(`infra/tests/recette-*.sh`) exécutés en CI sur `compose.test.yml` ; vérification de l'isolement par
`docker compose config`.
**Target Platform**: le VPS de production (Linux, Docker), sous `recette.<domaine>`.
**Project Type**: infrastructure / chaîne de livraison du monorepo.
**Performance Goals**: fusion → recette ≤ 15 min (SC-001) ; alerte ≤ 5 min après l'échec (SC-005).
**Constraints**: aucune action sur les services de production pendant un déploiement de recette (FR-012) ; mémoire
du VPS partagée (limites : API recette 768 Mo, base 256 Mo) ; dépend de la SPEC 025 pour le remplissage.
**Scale/Scope**: une recette, quelques utilisateurs (développeur + bureau), ~1 déploiement par fusion.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe | Statut | Note |
|---|---|---|
| I, II, IV, X (bilingue, mobile/desktop, accessibilité, maquettes) | N/A | aucun écran ajouté ; la recette sert les écrans existants |
| III Sobre en données | OK | rien de servi au public |
| V Rien d'inventé | OK | données de démo de la SPEC 020/025 seulement ; domaine `[À CONFIRMER]` hérité de la SPEC 012 |
| VI Le bureau garde la main | OK | production toujours déclenchée par étiquette humaine |
| VII Sécurité par défaut | OK | mot de passe de recette (hachage bcrypt dans Caddy), clé SSH restreinte, secrets distincts, noindex, e-mails capturés |
| VIII Simple à exploiter | Écart justifié | second projet Compose sur le même VPS ; écart à la spec technique §15 assumé par la spec 024 (voir Complexity Tracking) |
| IX Testé | OK | chaque scénario → test bats ou script de pile (voir quickstart) |
| Règles vérifiables (secrets hors dépôt) | OK | `infra/.env.recette` ignoré par git, `.env.recette.example` versionné |

Re-vérification après Phase 1 : inchangée.

## Project Structure

### Documentation (this feature)

```text
specs/024-deploiement-recette/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/commands.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
.github/workflows/
├── recette.yml              # NOUVEAU : push main (paths-ignore docs) → ci → images sha-<commit> → deploy-recette
└── recette-reset.yml        # NOUVEAU : workflow_dispatch → deploy-recette reset
infra/
├── compose.recette.yml      # NOUVEAU : projet cjd-recette (proxy interne, site, api, db, mailpit)
├── Caddyfile.recette        # NOUVEAU : Caddy interne de la recette (HTTP seul, /__version, /mailpit)
├── .env.recette.example     # NOUVEAU
├── deploy-recette.sh        # NOUVEAU : déploiement / retour arrière / reset de la recette
├── Caddyfile                # MODIFIÉ : bloc recette.{$DOMAINE} (basic_auth, noindex) → recette-proxy:80
├── compose.yml              # MODIFIÉ : proxy rejoint le réseau externe cjd-recette-edge
└── tests/
    ├── deploy-recette.bats  # NOUVEAU
    └── recette-isolation.sh # NOUVEAU
docs/exploitation/recette.md # NOUVEAU : installation une fois (clé, .env.recette, DNS)
```

**Structure Decision**: tout est dans `infra/` et `.github/workflows/`, à côté de la chaîne de la SPEC 012 ; aucun
changement dans `api/` ni `web/` (le mode démonstration vient de la SPEC 025).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Second projet Compose sur le VPS (VIII) | demandé par la spec 024 (recette permanente) | VPS séparé : coût et second serveur à exploiter ; reste possible sans changer les exigences si la mémoire manque |
| Modification ponctuelle du Caddy de production | un seul processus peut écouter sur 443 | second Caddy sur un autre port : adresse non standard, certificat à part |
