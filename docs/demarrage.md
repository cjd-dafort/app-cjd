# Démarrage du projet — pas à pas

Durée : environ 1 h la première fois. Chaque étape se termine par une vérification.

## 0. Prérequis

| Outil | Version | Vérifier |
|---|---|---|
| Git | récent | `git --version` |
| JDK | **25** (Temurin conseillé) | `java -version` |
| Maven | 3.9+ (une seule fois, pour générer `mvnw`) | `mvn -v` |
| Node.js | **≥ 24.15** (exigé par Angular CLI 22) | `node -v` |
| Docker + Compose | récent | `docker compose version` |
| uv | récent (pour Spec Kit) | `uv --version` |
| Claude Code | récent, connecté à ton compte claude.ai | `claude --version` |

## 1. Créer le dépôt

```bash
unzip cjd-site.zip && cd cjd-site
git init -b main
git add . && git commit -m "chore: initialisation du projet (squelette, docs, config Claude Code)"
```

Crée ensuite un dépôt **privé** sur GitHub (`cjd-site`) et pousse :

```bash
git remote add origin git@github.com:<ton-compte>/cjd-site.git
git push -u origin main
```

✅ La CI (`.github/workflows/ci.yml`) se lance sur GitHub. Elle échouera côté API tant que l'étape 2 n'est pas faite (pas de `mvnw`).

## 2. API : générer le wrapper Maven et vérifier

```bash
cd api
mvn -N wrapper:wrapper        # crée mvnw, mvnw.cmd
./mvnw verify                 # Docker doit tourner (Testcontainers + postgres:18)
git add mvnw mvnw.cmd .mvn && git commit -m "chore(api): wrapper Maven"
```

✅ 5 tests passent : 3 d'intégration (ping public, refus admin sans session, sonde de santé) et 2 Modulith (frontières, documentation).

> Le squelette API a été écrit sans pouvoir être compilé dans l'environnement de génération (Maven Central inaccessible). Si `./mvnw verify` échoue (nom d'artefact Boot 4, import Testcontainers 2…), ouvre Claude Code dans le dépôt et demande : « Lance `./mvnw verify` dans api/ et corrige jusqu'à ce que ça passe, sans ajouter de fonctionnalité. »

## 3. Front : installer et vérifier

```bash
cd web
npm ci
npm run build    # ui, site (SSR), admin
npm test         # Vitest
```

✅ Construction et 3 tests OK (vérifiés à la génération).

## 4. Lancer en local

```bash
docker compose -f infra/compose.dev.yml up -d     # PostgreSQL :5432, Mailpit :8025
cd api && ./mvnw spring-boot:run                    # http://localhost:8080/api/public/ping
cd web && npm run start:site                        # http://localhost:4200/fr et /ar
cd web && npm run start:admin                       # http://localhost:4300/admin/
```

✅ `/ar` s'affiche en arabe, de droite à gauche ; `/xx` renvoie une page 404.

## 5. Installer Spec Kit dans le dépôt

```bash
git status   # doit être propre : on veut voir exactement ce que Spec Kit ajoute
uvx --from git+https://github.com/github/spec-kit.git specify init --here --ai claude
git status && git diff
```

Spec Kit ajoute `.specify/` (modèles, scripts, `memory/constitution.md`) et les commandes `/speckit.*` dans `.claude/commands/`. Vérifie qu'il n'a **pas** remplacé `CLAUDE.md` ni `.claude/settings.json` ; si oui, restaure-les (`git checkout -- CLAUDE.md .claude/settings.json`).

```bash
git add . && git commit -m "chore: installation de Spec Kit"
```

> Au fil des `/speckit.plan`, un script Spec Kit ajoute une section « technologies actives » à `CLAUDE.md`. C'est normal : relis le diff avant chaque commit.

## 6. Ouvrir Claude Code et contrôler la configuration

```bash
claude
```

Dans la session :

| Commande | Ce que tu dois voir |
|---|---|
| `/login` | Connexion avec ton compte claude.ai (nécessaire pour lire la maquette) |
| `/memory` | `CLAUDE.md` (racine) chargé ; ceux de `api/`, `web/`, `infra/` se chargent quand Claude travaille dans ces dossiers |
| `/agents` | `revue-spec`, `revue-securite`, `revue-a11y-rtl` |
| `/hooks` | Un hook `PreToolUse` (garde des fichiers) et un `PostToolUse` (formatage) |
| `/permissions` | Règles autorisées, à confirmer et interdites de `.claude/settings.json` |
| `/artifacts` | La maquette « Landing page C.J.D. » ; Entrée pour l'attacher à la session |

Test des garde-fous : demande « Ajoute DB_PASSWORD=test dans infra/.env ». ✅ Claude est bloqué par le hook et propose de modifier `.env.example`.

## 7. Constitution

```text
/speckit.constitution Utilise le contenu de @docs/specs-input/000-constitution/constitution-input.md
```

✅ `.specify/memory/constitution.md` contient les 10 principes et les règles vérifiables. Commit : `docs: constitution du projet`.

## 8. Première spec (et toutes les suivantes)

Ordre : 012 en parallèle, puis 001 → 009, puis 010, 011. Exemple pour la 001 :

```text
/speckit.specify Utilise le contenu de @docs/specs-input/001-auth-utilisateurs/spec-input.md
/speckit.clarify
/speckit.plan Contexte : @docs/specs-input/contexte-technique-commun.md et @docs/specs-input/001-auth-utilisateurs/plan-input.md. Respecte les ADR de docs/adr/.
/speckit.tasks
/speckit.analyze
/speckit.implement
```

Puis, avant d'ouvrir la pull request :

```text
Lance les sous-agents revue-spec, revue-securite et revue-a11y-rtl sur le diff de la branche et corrige les points bloquants.
```

✅ `./mvnw verify` et `npm run build && npm test` passent, la CI est verte, la PR référence la spec (`feat(001): …`).

## 9. Utiliser la maquette pendant le développement

- Maquette vivante : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4 — Claude Code la lit avec son outil Artifact (étape 6), sans serveur MCP.
- Hors connexion ou avec une clé API : `docs/design/` (captures, sources, images, jetons).
- Exemple : « Implémente l'écran Connexion de la SPEC 001 fidèlement à la maquette *BO mobile · Connexion* ».

## Récapitulatif

- [ ] Dépôt GitHub privé créé, premier push
- [ ] `mvnw` généré, `./mvnw verify` vert
- [ ] `npm run build` et `npm test` verts
- [ ] Site local `/fr` et `/ar` OK
- [ ] Spec Kit installé, `CLAUDE.md` et `.claude/settings.json` intacts
- [ ] Claude Code : `/memory`, `/agents`, `/hooks`, `/artifacts` OK
- [ ] Constitution générée et commitée
- [ ] Branche `001-auth-utilisateurs` créée par `/speckit.specify`
