# CLAUDE.md — Site et backoffice du Club des Jeunes de Dafort (C.J.D.)

Site public bilingue FR/AR (mobile et desktop à égalité) et backoffice pour le bureau de l'association.
Monorepo : `api/` (Spring Boot 4.1, Java 25), `web/` (Angular 22 : `site` SSR, `admin`, `ui`), `infra/` (Docker Compose, Caddy).
Méthode : **spec-driven development avec GitHub Spec Kit**. On ne code rien qui ne soit pas dans une spec.

## Sources de vérité (dans cet ordre)

1. `.specify/memory/constitution.md` — principes non négociables (après `/speckit-constitution`).
2. `specs/NNN-*/spec.md`, `plan.md`, `tasks.md` — la spec en cours.
3. `docs/reference/specification-fonctionnelle-cjd.md` — les 15 specs d'origine (SPEC 001 à 015, version 1.2 : mobile et desktop à égalité ; module Finances 013 à 015).
4. `docs/reference/specification-technique-cjd.md` + `docs/adr/` — choix techniques. En cas de conflit avec la spec fonctionnelle, **la spec technique gagne** pour la technique.
5. Maquette vivante (**source primaire**) : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4 ; `docs/design/` = jetons de design et copie de secours des planches (peut être en retard).
   (lisible avec l'outil Artifact quand la session est connectée avec `/login` au compte claude.ai propriétaire ; sinon utiliser les copies de `docs/design/`).

Ne lis pas ces documents en entier par réflexe : ouvre la section de la spec concernée.

## Déroulé Spec Kit

`/speckit-specify` (entrée : `docs/specs-input/NNN-*/spec-input.md`) → `/speckit-clarify` → `/speckit-plan` (entrée : §2 de la spec technique + `docs/specs-input/NNN-*/plan-input.md`) → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`.
Spec Kit est installé en *skills* (`.claude/skills/speckit-*`), d'où les tirets : les docs plus anciennes écrivent `/speckit.xxx`, c'est la même commande.
Ordre des specs : 012 (en parallèle), 001, 002, 003, 004, 005, 006, 007, 008, 009, puis 010, 011. Module Finances : 013 → 014 → 015, qui peut démarrer dès que 001 à 003 sont livrées (indépendant de la mise en ligne du site).

## Commandes

| Action | Commande |
|---|---|
| Services de dev (PostgreSQL, Mailpit) | `docker compose -f infra/compose.dev.yml up -d` |
| API : lancer / tester / formater | `cd api && ./mvnw spring-boot:run` · `./mvnw verify` · `./mvnw spotless:apply` |
| Site / backoffice | `cd web && npm run start:site` (4200) · `npm run start:admin` (4300) |
| Front : construire / tester | `cd web && npm run build` · `npm test` |
| Données de démonstration (dev / recette) | `node scripts/seed-demo.mjs` (`CJD_API_URL`, rejouable ; jamais en production) |

Avant de déclarer une tâche finie : `./mvnw verify` et/ou `npm run build && npm test` passent.

## Règles du projet

- **Bilingue à égalité** : tout texte visible du site existe en FR et AR. Aucun texte d'interface codé en dur dans `site` : dictionnaires `web/projects/site/src/i18n/*.json` ; contenus éditoriaux en paires `*_fr` / `*_ar`.
- **RTL** : uniquement des propriétés CSS logiques (`ms-*`, `pe-*`, `text-start`, `inset-inline-*`). Jamais `left`/`right`/`ml-*`/`mr-*`.
- **Mobile et desktop à égalité** (constitution II, spec v1.2) : chaque écran a une maquette mobile (390 px, `BO-Mobile-*`) ET desktop (1440 px, `BO-PC-*`), livrées, testées et acceptées ensemble ; bascule à 1024 px ; aucun défilement horizontal de 360 à 1920 px ; E2E Playwright en format mobile ET desktop ; Lighthouse « mobile 4G lente » ET « desktop » (LCP < 2,5 s, accessibilité ≥ 95) ; backoffice installable (PWA). Un écran n'est fini que dans les deux formats.
- **Rien d'inventé** : une donnée manquante s'affiche en repère `[À CONFIRMER]`. N'invente ni chiffres, ni noms, ni numéros de téléphone ou de don.
- **Langue du code : anglais** (ADR-0008). Tous les identifiants sont en anglais : classes, méthodes, variables, fichiers, paquets, sélecteurs, routes du backoffice, chemins REST (`/api/admin/news`), tables et colonnes SQL, champs JSON, valeurs d'énumération, clés Transloco, noms de méthodes de test. Traduction des termes métier : `docs/glossary.md` (une seule traduction par terme, l'ajouter avant de coder). Restent en français : commentaires, messages utilisateur, libellés du backoffice, documentation, specs, commits. Les URL publiques du site (`/fr/…`, `/ar/…`) sont du contenu, pas du code.
- **Composants réutilisables** : tout motif d'interface présent sur deux écrans de la maquette (ou déjà deux fois dans le code) devient un composant Angular de `web/projects/ui`. Vérifier `ui/src/public-api.ts` avant d'en créer un. Détail : `web/CLAUDE.md`.
- **Maquette : l'artifact distant fait foi.** Avant tout travail d'écran, lire la ou les planches concernées avec l'outil Artifact (`action: list, scope: files` pour voir les planches, puis `read` de `project/<Planche>.dc.html`). `docs/design/` n'est qu'une copie de secours, possiblement en retard : ne coder depuis elle que si l'artifact est illisible, et le signaler. Ne jamais modifier l'artifact sans demande explicite.
- **Dépendances** : préfère celles de la spec technique. Si une dépendance manque, ajoute-la sans me demander quand elle est standard, maintenue, sous licence permissive et utile à la spec en cours ; justifie-le dans `plan.md` et dans le message de commit. Demande seulement si elle pèse > 20 ko côté front, est sous licence copyleft ou change l'architecture.
- **Migrations Flyway** : une nouvelle migration par changement ; ne modifie jamais une migration déjà commitée (un hook le bloque).
- **Secrets** : jamais de mot de passe, clé ou `.env` dans le dépôt ni dans les journaux.
- **Tests** : chaque scénario d'acceptation d'une spec devient un test (JUnit/Testcontainers côté API, Vitest/Playwright côté front).
- **Commits** : Conventional Commits en français, avec la spec en portée : `feat(006): publication d'une action`.

## Autonomie

Travaille de bout en bout sans demander de validation pour les décisions courantes :

- **Enchaîne** le déroulé Spec Kit d'une spec (specify → clarify → plan → tasks → analyze → implement) sans pause entre les étapes. Pour `clarify`, réponds toi-même avec l'option recommandée quand la spec, la constitution ou la spec technique tranche ; note l'hypothèse dans la spec. Ne me pose que les questions dont la réponse change le périmètre métier et n'est écrite nulle part.
- **Corrige-toi** : si `verify`, `build`, `test` ou une revue échoue, diagnostique, corrige et relance jusqu'au vert, sans me demander.
- **Branches et commits** : crée la branche `NNN-nom` de la spec, commite par tâche ou groupe cohérent (Conventional Commits), sans demander. Ouvre la PR (`gh pr create`) quand la spec est finie et verte.
- **Revues** : lance toi-même `revue-spec`, `revue-securite`, `revue-a11y-rtl` avant la PR, corrige les points bloquants, puis relance.
- **Hypothèses plutôt que questions** : en cas de doute mineur (nommage, structure interne, détail visuel conforme à la maquette), choisis, applique, puis liste l'hypothèse dans le compte rendu final.
- **Compte rendu** : à la fin, résume en quelques lignes ce qui est fait, les hypothèses prises, ce qui reste `[À CONFIRMER]`.

Mise ajour de ticket : Met a jour le bord trello apres chaque lancement de : speckit.clarify , ... tasks

**Reste soumis à ma confirmation** (irréversible ou externe) : `git push --force`, suppression de données ou de branches distantes, toute commande sur le serveur de production, secrets et `.env`, modification de l'artifact de maquette, fusion de PR vers `main`, changement de la constitution.

## Revue avant fusion

Lance les sous-agents de `.claude/agents/` sur le diff de la branche :
`revue-spec` (conformité à la spec), `revue-securite` (sécurité, données personnelles), `revue-a11y-rtl` (accessibilité, bilingue, RTL).

## Repères par dossier

Règles détaillées : `api/CLAUDE.md`, `web/CLAUDE.md`, `infra/CLAUDE.md`.
