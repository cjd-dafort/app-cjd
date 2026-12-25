---
description: "Tâches de la SPEC 025 — données de démonstration chargées par migration de base"
---

# Tasks: Données de démonstration chargées par migration de base

**Input**: `specs/025-donnees-demo-flyway/` — plan.md, spec.md, research.md (R-01 à R-10), data-model.md,
contracts/demo-mode.md, quickstart.md

**Tests**: obligatoires (constitution IX, `qualite-revues.md` : un test par scénario d'acceptation) ; JUnit 5 +
Testcontainers dans `api/src/test/java/mr/cjd/site/demo/`. Écrits avant l'implémentation de chaque story.

**Source du contenu**: `scripts/demo/data.mjs` et les fonctions de `scripts/seed-demo.mjs` (rien d'inventé, FR-004 ;
champs absents → nuls, affichés `[À CONFIRMER]`). Les dates relatives du script (`year`, `iso`) deviennent
`current_date` / `extract(year from current_date)` dans le SQL.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Créer le module Spring Modulith `demo` : `api/src/main/java/mr/cjd/site/demo/package-info.java` (`@ApplicationModule`, dépendances autorisées : `media::api`, `common`) et le dossier `api/src/main/resources/db/demo/`
- [X] T002 [P] Copier les 19 images de `docs/design/images/` vers `api/src/main/resources/db/demo/images/` (mêmes noms de fichiers, ceux cités par `scripts/demo/data.mjs`)
- [X] T003 [P] Ajouter au glossaire `docs/glossary.md` : « mode démonstration » → `demo mode`, « lot de démonstration » → `demo batch`
- [X] T004 [P] Déclarer la propriété `cjd.demo.mode` (défaut `false`, commentaire SPEC 025) dans `api/src/main/resources/application.yml`, section `cjd:`

---

## Phase 2: Foundational (bloque toutes les stories)

- [X] T005 Créer `api/src/main/java/mr/cjd/site/demo/DemoIds.java` : UUID v7 figés (constantes) pour chaque ligne et chaque média de démonstration, plus les nombres attendus (actions 8, membres du bureau 6, partenaires 3, messages 3, actualités 3, membres `[DÉMO]` 3, médias = 1 logo + 1 accroche + 8 actions + 6 portraits + logos des partenaires (nombre exact compté dans `data.mjs`), écritures de caisse, rapports) — data-model.md « Volumes attendus »
- [X] T006 Créer `api/src/main/java/mr/cjd/site/demo/DemoConfig.java` : `@Configuration @ConditionalOnProperty(name="cjd.demo.mode", havingValue="true")` ; bean `demoFlyway` (`Flyway.configure().dataSource(new TransactionAwareDataSourceProxy(ds)).locations("classpath:db/demo").table("flyway_demo_history").outOfOrder(true).group(true).validateOnMigrate(true).baselineOnMigrate(false).javaMigrations(<beans JavaMigration du paquet demo.migration>).callbacks(<DemoDataCheck>)`) ; initialiseur qui appelle `migrate()` dans un `TransactionTemplate` (une seule transaction pour lots SQL, photos et contrôle, research R-04) après l'initialiseur Flyway de Spring Boot (`@DependsOn("flywayInitializer")`), ignoré si `cjd.command` est posé (research R-06) ; journaux du contrat `contracts/demo-mode.md` (« Démonstration : N lot(s) appliqué(s) : … » / « Démonstration : à jour (dernier lot V…) »)
- [X] T007 Traduire les erreurs de `demoFlyway` dans `DemoConfig` : somme de contrôle → ajouter « écrire un nouveau lot ou remettre à zéro » ; échec de lot → « Démonstration : échec du lot V… : <donnée en cause> » (FR-010), puis relancer pour arrêter le démarrage

**Checkpoint** : `CJD_DEMO_MODE=true` crée `flyway_demo_history` sur une base vide (aucun lot encore).

---

## Phase 3: User Story 1 — Un environnement de démonstration démarre déjà rempli (P1) 🎯 MVP

**Goal**: sur base vide, démarrer avec `CJD_DEMO_MODE=true` suffit à afficher le contenu de la maquette (texte).

**Independent Test**: quickstart étapes 1 à 3.

### Tests US1

- [X] T008 [P] [US1] `DemoDataTests.loadsMockupContentOnEmptyDatabase` dans `api/src/test/java/mr/cjd/site/demo/DemoDataTests.java` : `@SpringBootTest(properties="cjd.demo.mode=true")` + Testcontainers ; compte les lignes publiées FR + AR par `DemoIds` (US1-1, SC-001)
- [X] T009 [P] [US1] `DemoDataTests.secondStartupAddsNothing` : deux démarrages de contexte sur la même base, mêmes nombres (US1-2, SC-003)
- [X] T010 [P] [US1] `DemoDataTests.manualEditSurvivesRestart` : modifier un titre d'action par le service, redémarrer, titre conservé (US1-3)
- [X] T011 [P] [US1] `DemoDataTests.reloadsAfterDatabaseReset` : base recréée → contenu rechargé (US1-4)
- [X] T012 [P] [US1] `DemoDataTests.failingBatchRollsBackAndNamesData` (lot de test invalide dans `src/test/resources/db/demo-broken/`) et `modifiedBatchStopsStartup` et `migrateCommandSkipsDemo` (edge cases, FR-010) ; le test d'échec vérifie qu'aucune ligne (y compris `media`) ni aucun fichier ne reste après un lot de photos en échec

### Implémentation US1 (lots SQL : insertions seules, `ON CONFLICT DO NOTHING`, UUID de `DemoIds`, publiés FR + AR)

- [X] T013 [P] [US1] `api/src/main/resources/db/demo/V002_1__settings.sql` — paramètres du site (`seed-demo.mjs` `settings()`, `data.mjs` `settings`) ; numéros de don, bénéficiaire, e-mail de réception laissés nuls (FR-004)
- [X] T014 [P] [US1] `V004_1__hero.sql` — accroche publiée (`hero()`), sans photo (ajoutée en US3)
- [X] T015 [P] [US1] `V005_1__findings.sql` — constat publié (`findings()`)
- [X] T016 [P] [US1] `V006_1__actions.sql` — 8 actions avec résultats, publiées (`actions()`), sans photo
- [X] T017 [P] [US1] `V007_1__team.sql` — 6 membres du bureau, partenaires (3), textes « Devenir partenaire » / publics (`team()`, `partners()`, `audiences()`), sans portraits ni logos
- [X] T018 [P] [US1] `V008_1__about.sql` — « Qui sommes-nous » publié (`about()`)
- [X] T019 [P] [US1] `V009_1__messages.sql` — 3 messages de test (`messages()`)
- [X] T020 [P] [US1] `V010_1__news.sql` — 3 actualités publiées (`news()`)
- [X] T021 [P] [US1] `V013_1__cashbook.sql` — trésorier de démonstration (rôle trésorier, sans mot de passe, `tresorier-demo@cjd.local`) et écritures de caisse (`demoTreasurer()`, `cashbook()`, `cashbookHistory()`) ; respect des triggers V013_2
- [X] T022 [P] [US1] `V014_1__members_dues.sql` — barème de l'année, 3 membres `[DÉMO] …` et leurs paiements (`members()`)
- [X] T023 [P] [US1] `V015_1__reports.sql` — rapports et transparence de l'année précédente publiée (`reports()`)
- [X] T024 [US1] `api/src/main/java/mr/cjd/site/demo/DemoDataCheck.java` : callback Flyway `afterMigrate`, exécuté dans la transaction Spring du chargement (voit les lignes des lots), qui vérifie les règles portées par le code (publication complète FR/AR via `PublishableContent`) et échoue en nommant le contenu (FR-009, research R-08)
- [X] T025 [US1] Mettre à jour `.claude/skills/demo-local/scripts/start-demo.sh` et `.claude/skills/demo-local/SKILL.md` : API lancée avec `CJD_DEMO_MODE=true`, plus d'appel à `seed-demo.mjs` ; remise à zéro = `docker compose -f infra/compose.dev.yml down -v` + vider `api/data/media`

**Checkpoint** : T008-T012 verts ; `/fr` et `/ar` remplis (texte).

---

## Phase 4: User Story 2 — Jamais de données de démonstration en production (P1)

**Goal**: aucune donnée ni historique de démo en production ; refus explicite sous `prod`.

**Independent Test**: quickstart étape 4.

### Tests US2

- [X] T026 [P] [US2] `api/src/test/java/mr/cjd/site/demo/DemoModeGuardTests.java` : `refusesDemoModeUnderProd` (profil `prod` + `cjd.demo.mode=true` → échec du démarrage avec « Mode démonstration refusé sous le profil prod (SPEC 025, FR-005) », sans connexion base) ; `allowsDemoModeUnderStaging` (US2-2)
- [X] T027 [P] [US2] `api/src/test/java/mr/cjd/site/demo/DemoHistoryTests.java` : `noDemoTableWithoutDemoMode` (US2-1, SC-004) et `schemaHistoryIdenticalWithDemo` (`flyway_schema_history` identique avec et sans démo, US2-3)

### Implémentation US2

- [X] T028 [US2] `api/src/main/java/mr/cjd/site/demo/DemoModeGuard.java` : `EnvironmentPostProcessor` — si `cjd.demo.mode=true` et profil `prod` actif → `IllegalStateException` avec le message du contrat ; enregistré dans `api/src/main/resources/META-INF/spring.factories` (ou `spring/org.springframework.boot.EnvironmentPostProcessor` selon Spring Boot 4.1)
- [X] T029 [P] [US2] Vérifier que `infra/compose.yml` et `infra/.env.example` ne contiennent pas `CJD_DEMO_MODE` ; retirer le commentaire « [nom du réglage à aligner sur la 025] » de `infra/compose.staging.yml`

---

## Phase 5: User Story 3 — Les photos de démonstration se comportent comme de vraies photos (P2)

**Goal**: chaque photo de démo a toutes ses variantes SPEC 003 et son alt FR/AR.

**Independent Test**: quickstart étape 5.

### Tests US3

- [X] T030 [P] [US3] `DemoDataTests.everyDemoPhotoHasAllVariants` (toutes les variantes de `MediaVariant` sur disque, alt FR et AR non vides, SC-005) et `deletedPhotoNotRecreated` (US3-2)

### Implémentation US3

- [X] T031 [US3] Ajouter `Media importDemo(InputStream content, String originalName, Slot slot, String altFr, String altAr, UUID id)` à `api/src/main/java/mr/cjd/site/media/api/MediaApi.java`, implémenté dans `MediaApiImpl` en réutilisant le traitement de `MediaService` (contrôles type/dimensions, variantes, original privé, suppression des fichiers en `afterCompletion` si annulation) sans `UploadLimiter` ni contrôle de rôle ; auteur système (`user_id` nul) dans le journal ; `id` imposé, `ON CONFLICT` → média existant renvoyé (research R-04)
- [X] T032 [P] [US3] `api/src/main/java/mr/cjd/site/demo/migration/V002_2__logo.java` : logo du club (`data.mjs` `logo`) → `importDemo`, puis rattachement aux paramètres
- [X] T033 [P] [US3] `V004_2__hero_photo.java` et `V006_2__actions_photos.java` : photo de l'accroche et des 8 actions, alt FR/AR de `data.mjs`, rattachées si le champ photo est encore nul
- [X] T034 [P] [US3] `V007_2__portraits_logos.java` : 6 portraits (alt « Portrait de <nom> » / « صورة <nom> ») et logos des partenaires, rattachés si encore nuls
- [X] T035 [US3] Déclarer les migrations Java comme beans (`@Component`) et les passer à `demoFlyway` dans `DemoConfig.java`

---

## Phase 6: Polish & transverse

- [X] T036 Supprimer `scripts/seed-demo.mjs` et `scripts/demo/` (garder `scripts/lib/client.mjs`, utilisé par `infra/tests/restore-access.mjs`) (FR-012)
- [X] T037 [P] Mettre à jour `CLAUDE.md` (ligne « Données de démonstration » du tableau des commandes : `CJD_DEMO_MODE=true` au démarrage de l'API)
- [X] T038 [P] Mettre à jour `docs/exploitation.md` et `docs/runbooks/recette.md` (chargement au démarrage, remise à zéro) selon `contracts/demo-mode.md`
- [X] T039 [P] Mettre à jour `docs/reference/specification-technique-cjd.md` §14 (ligne Local) : lots versionnés `db/demo`, historique `flyway_demo_history`, `CJD_DEMO_MODE`, au lieu de `R__demo.sql` en profil `dev`
- [X] T040 [P] Annoter les guides et tâches des specs 011, 012, 015 et 021 qui citent `scripts/seed-demo.mjs` (`specs/011-tableau-de-bord/quickstart.md`, `specs/012-deploiement-exploitation/quickstart.md`, `specs/015-rapports-transparence/quickstart.md`, `specs/021-cartes-membre/quickstart.md`) : « remplacé par `CJD_DEMO_MODE=true` (SPEC 025) »
- [X] T041 Lancer `cd api && ./mvnw spotless:apply && ./mvnw verify` jusqu'au vert, puis dérouler `quickstart.md`
- [X] T042 Revues avant PR : sous-agents `revue-spec` et `revue-securite` (pas de `web/` touché → pas de `revue-a11y-rtl` ni `verification-maquette`, sauf si le diff touche `web/`) ; corriger les points bloquants ; `gh pr create`
- [X] T043 Contrôle des données bloquant au premier chargement seulement, avertissement ensuite (FR-009) ; `SpringCommitDataSource` : un premier chargement refusé est réellement annulé (FR-010)

---

## Écarts d'implémentation

Voir research R-11 : une migration Java unique pour les médias (`V001_2__DemoMedia`, à la place de T032-T034 par
groupe), médias retrouvés par nom (`demo_media`), pas de `DemoIds`, justificatifs de caisse non repris, refus d'une base
déjà remplie, auteur de démonstration désactivé. `docs/demarrage.md` mis à jour en plus (il citait le script).

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP). US2 ne dépend que de la Phase 2 (parallélisable avec US1). US3 dépend de US1 (rattache les photos aux lignes créées par les lots SQL). Polish après les trois.
- Dans US1 : tests T008-T012 d'abord (rouges), lots T013-T023 en parallèle, puis T024, T025.
- T031 avant T032-T035.

## Parallel Example

```text
US1 : T013 … T023 (un fichier SQL chacun) en parallèle
US2 : T026, T027, T029 en parallèle
US3 : T032, T033, T034 après T031
```

## Implementation Strategy

1. MVP = Phases 1-3 (texte de démo au démarrage) ; valider quickstart 1-3.
2. US2 (garde de production) avant toute fusion : condition de sécurité.
3. US3 (photos), puis Polish et retrait du script.
