# CLAUDE.md — Site et backoffice du Club des Jeunes de Dafort (C.J.D.)

Site public bilingue FR/AR (mobile et desktop à égalité) et backoffice pour le bureau de l'association.
Monorepo : `api/` (Spring Boot 4.1, Java 25), `web/` (Angular 22 : `site` SSR, `admin`, `ui`), `infra/` (Docker Compose, Caddy).
Méthode : **spec-driven development avec GitHub Spec Kit**. On ne code rien qui ne soit pas dans une spec.

## Sources de vérité (dans cet ordre)

1. `.specify/memory/constitution.md` — principes non négociables.
2. `specs/NNN-*/spec.md`, `plan.md`, `tasks.md` — la spec en cours.
3. `docs/reference/specification-fonctionnelle-cjd.md` — les specs racines et leurs specs enfants (`NNN.x`).
4. `docs/reference/specification-technique-cjd.md` + `docs/adr/` — choix techniques. En cas de conflit avec la spec
   fonctionnelle, **la spec technique gagne** pour la technique.
5. Maquette vivante (**source primaire**) : https://claude.ai/artifact/YFL9PSt9dtQCKgJ1QmHkz4 ; `docs/design/` =
   jetons et copie de secours (détail : `.claude/rules/maquette-design.md`).

Ne lis pas ces documents en entier par réflexe : ouvre la section de la spec concernée.

## Déroulé Spec Kit

`/speckit-specify` (entrée : `docs/specs-input/NNN-*/spec-input.md`) → `/speckit-clarify` → `/speckit-plan` (entrée :
§2 de la spec technique + `docs/specs-input/NNN-*/plan-input.md`) → `/speckit-tasks` → `/speckit-analyze` →
`/speckit-implement`. Spec Kit est installé en *skills* (`.claude/skills/speckit-*`) : `/speckit.xxx` des docs
anciennes = même commande.
**Trello** : mettre à jour la carte de la spec sur le tableau C.J.D. après chaque étape, de `clarify` à `tasks`.

## Commandes

| Action | Commande |
|---|---|
| Services de dev (PostgreSQL, Mailpit) | `docker compose -f infra/compose.dev.yml up -d` |
| API : lancer / tester / formater | `cd api && ./mvnw spring-boot:run` · `./mvnw verify` · `./mvnw spotless:apply` |
| Site / backoffice | `cd web && npm run start:site` (4200) · `npm run start:admin` (4300) |
| Front : construire / tester | `cd web && npm run build` · `npm test` |
| E2E affectés (jamais la suite complète en local) | `cd web && npx playwright test e2e/<parcours>.spec.ts --project=mobile --project=desktop` |
| Garde-fous de l'assistant | `node --test '.claude/hooks/tests/*.test.mjs'` |
| Données de démonstration (dev / recette) | `CJD_DEMO_MODE=true ./mvnw spring-boot:run` : chargées au démarrage (SPEC 025) ; refusé sous `prod` |

## Règles du projet

Rangées par thème dans `.claude/rules/` ; les fichiers avec `paths:` ne se chargent que pour leur partie du dépôt.
Les règles marquées **(hook : …)** sont appliquées par `.claude/hooks/garde-fichiers.mjs`, qui refuse l'écriture
fautive ; `garde-e2e.mjs` refuse la suite E2E complète en local.

| Fichier | Contenu |
|---|---|
| `conventions.md` | Langue du code (anglais) et glossaire, rien d'inventé, dépendances, commits. Toujours chargé. |
| `qualite-revues.md` | Mobile et desktop à égalité, un test par scénario, définition de « fini », revues avant PR. Toujours chargé. |
| `bilingue-rtl.md` | FR/AR à égalité, dictionnaires (hook i18n-keys), propriétés CSS logiques (hook rtl). |
| `maquette-design.md` | L'artifact fait foi, jetons (hook hex-color), composants réutilisables, intégration d'une planche. |
| `front.md` | Projets Angular, SSR, formulaires, accessibilité, budget, commandes front. |
| `api.md` | Spring Modulith, conventions Spring, routes, sécurité, e-mail, médias, tests 401/403. |
| `base-de-donnees.md` | Flyway (hook flyway-migration), compatibilité N-1, transaction unique, UUID v7. |
| `infra-securite.md` | Secrets (hook secrets), exploitation SPEC 012, actions soumises à confirmation. |

## Autonomie

Travaille de bout en bout sans demander de validation pour les décisions courantes :

- **Enchaîne** le déroulé Spec Kit d'une spec sans pause. Pour `clarify`, réponds toi-même avec l'option recommandée
  quand la spec, la constitution ou la spec technique tranche ; note l'hypothèse dans la spec. Ne me pose que les
  questions dont la réponse change le périmètre métier et n'est écrite nulle part.
- **Corrige-toi** : si `verify`, `build`, `test` ou une revue échoue, diagnostique, corrige et relance jusqu'au vert.
- **Branches et commits** : crée la branche `NNN-nom` de la spec, commite par tâche ou groupe cohérent, sans
  demander. Ouvre la PR (`gh pr create`) quand la spec est finie et verte en local, puis suis la CI jusqu'à
  `ci-ok` vert : il bloque la fusion.
- **Revues** : lance les trois sous-agents de revue avant la PR (`qualite-revues.md`), corrige les points
  bloquants, puis relance. Exception : les écarts de `verification-maquette` me sont soumis avant implémentation.
- **Hypothèses plutôt que questions** : en cas de doute mineur (nommage, structure interne, détail visuel conforme à
  la maquette), choisis, applique, puis liste l'hypothèse dans le compte rendu final.
- **Compte rendu** : à la fin, résume ce qui est fait, les hypothèses prises, ce qui reste `[À CONFIRMER]`.

**Reste soumis à ma confirmation** (irréversible ou externe) : `git push --force`, suppression de données ou de
branches distantes, toute commande sur le serveur de production, secrets et `.env`, modification de l'artifact de
maquette, fusion de PR vers `main`, changement de la constitution. Mécanismes : `infra-securite.md`.
