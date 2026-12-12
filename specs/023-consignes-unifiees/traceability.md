# Traçabilité des consignes (spec 023, FR-004)

## Écarts du code existant (FR-018)

Balayage `node .claude/hooks/garde-fichiers.mjs --scan` du 2026-12-12 (règles `rtl`, `hex-color`, `i18n-keys` sur
tous les fichiers suivis) : **0 écart**. Rien à corriger.

## Ancienne règle → nouvel emplacement

Légende : `R/` = `.claude/rules/` ; « doublon » = règle fusionnée avec celle de l'emplacement cité.

### `CLAUDE.md` (racine, 73 lignes)

| Règle | Nouvel emplacement |
|---|---|
| Présentation, monorepo, méthode Spec Kit | `CLAUDE.md` (en-tête) |
| Sources de vérité 1 à 5 | `CLAUDE.md` § Sources de vérité ; détail maquette → `R/maquette-design.md` § La maquette fait foi |
| Ne pas lire les documents en entier | `CLAUDE.md` § Sources de vérité |
| Déroulé Spec Kit, skills, ordre des specs | `CLAUDE.md` § Déroulé Spec Kit |
| Commandes | `CLAUDE.md` § Commandes (+ garde-fous) |
| « Avant de déclarer une tâche finie… » | `R/qualite-revues.md` § Tests |
| Bilingue à égalité, dictionnaires, `*_fr`/`*_ar` | `R/bilingue-rtl.md` § Bilingue (hook i18n-keys) |
| RTL : propriétés logiques | `R/bilingue-rtl.md` § RTL (hook rtl) |
| Mobile et desktop à égalité | `R/qualite-revues.md` § Mobile et desktop |
| Rien d'inventé | `R/conventions.md` § Contenu |
| Langue du code : anglais, glossaire | `R/conventions.md` § Langue |
| Composants réutilisables | `R/maquette-design.md` § Composants réutilisables |
| Maquette : l'artifact fait foi | `R/maquette-design.md` § La maquette fait foi |
| Dépendances | `R/conventions.md` § Dépendances |
| Migrations Flyway | `R/base-de-donnees.md` (hook flyway-migration) |
| Secrets | `R/infra-securite.md` § Secrets (hook secrets) |
| Tests : un scénario = un test | `R/qualite-revues.md` § Tests |
| Commits | `R/conventions.md` § Commits |
| Autonomie (6 puces) | `CLAUDE.md` § Autonomie |
| Mise à jour Trello | `CLAUDE.md` § Déroulé Spec Kit |
| Reste soumis à confirmation | `CLAUDE.md` § Autonomie ; mécanismes → `R/infra-securite.md` § Actions soumises à confirmation |
| Revue avant fusion | `R/qualite-revues.md` § Revues avant fusion |
| Repères par dossier | supprimée : remplacée par l'index des fichiers de règles (`CLAUDE.md` § Règles du projet) |

### `api/CLAUDE.md` (40 lignes)

| Règle | Nouvel emplacement |
|---|---|
| Versions, références | `R/api.md` (en-tête) |
| Architecture Modulith (4 puces) | `R/api.md` § Architecture |
| Identifiants en anglais | supprimée, doublon de `R/conventions.md` § Langue (propriétés `cjd.*`, `CJD_*` ajoutées) |
| Starters Spring Boot 4, DTO `record`, règles dans les entités, publication, erreurs, `Clock`, routes, sécurité, e-mail, médias | `R/api.md` § Conventions |
| Champs bilingues `BilingualText` | `R/bilingue-rtl.md` § Bilingue |
| Base de données (4 puces) | `R/base-de-donnees.md` |
| `./mvnw verify`, tests 401/403 | `R/api.md` § Tests |
| Nommage des méthodes de test | `R/conventions.md` § Langue |

### `web/CLAUDE.md` (44 lignes)

| Règle | Nouvel emplacement |
|---|---|
| Versions, références | `R/front.md` (en-tête) |
| Projets `site`, `admin`, `ui` | `R/front.md` § Projets |
| `LangueService` et `dir` | `R/bilingue-rtl.md` § RTL |
| Standalone, signals, pas de NgModule | `R/front.md` § Règles |
| Code compatible SSR | `R/front.md` § Règles (avertissement ssr-globals) |
| Identifiants en anglais | supprimée, doublon de `R/conventions.md` § Langue |
| Aucun texte en dur, fr.json **et** ar.json | supprimée, doublon de `R/bilingue-rtl.md` § Bilingue |
| RTL : utilitaires logiques, interdits | supprimée, doublon de `R/bilingue-rtl.md` § RTL |
| Couleurs et polices : jetons | `R/maquette-design.md` § Jetons (hook hex-color) |
| Accessibilité, formulaires, appels API, images, budget | `R/front.md` § Règles |
| Composants réutilisables (5 puces) | `R/maquette-design.md` § Composants ; `bo-auth-shell`, `wide`, navigation → `R/front.md` § Règles |
| Intégration de la maquette (5 étapes) | `R/maquette-design.md` § Intégrer une planche ; étape 5 → `R/conventions.md` § Contenu |
| Commandes | `R/front.md` § Commandes |

### `infra/CLAUDE.md` (21 lignes)

| Règle | Nouvel emplacement |
|---|---|
| Références | `R/infra-securite.md` (en-tête) |
| V1 Compose + Caddy + `.env` | `R/infra-securite.md` § Configuration |
| Ne lis pas et n'écris pas `infra/.env` | `R/infra-securite.md` § Secrets (hook secrets) |
| Configuration par variable d'environnement, images figées, `NG_ALLOWED_HOSTS` | `R/infra-securite.md` § Configuration |
| Docker en production sous confirmation | `R/infra-securite.md` § Actions soumises à confirmation |
| Exploitation SPEC 012 (8 puces) | `R/infra-securite.md` § Exploitation |
