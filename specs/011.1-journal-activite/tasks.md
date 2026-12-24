---

description: "Tâches de la SPEC 011.1 — Journal d'activité"
---

# Tasks: Journal d'activité

**Input**: documents de `/specs/011.1-journal-activite/` — plan.md, spec.md, research.md (R-xx), data-model.md (annexe :
catalogue des codes), contracts/audit-log-api.yaml, quickstart.md

**Prerequisites**: SPEC 011 livrée (journal, fil, purge, écran `/activity`) ; SPEC 013.1 (PR #66) fusionnée pour T019
seulement.

**Tests**: INCLUS (constitution IX) ; un test par scénario d'acceptation (table dans `quickstart.md`), écrit avant le code
de sa story.

**Organization**: par user story ; US1 = lire le journal (MVP), US2 = filtrer et rechercher, US3 = exporter.

## Format: `[ID] [P?] [Story] Description`

- **[P]** : fichiers différents, aucune dépendance sur une tâche non terminée.
- Abréviations : `api/…/x/` = `api/src/main/java/mr/cjd/site/x/`, `test/…/x/` = `api/src/test/java/mr/cjd/site/x/`,
  `admin/` = `web/projects/admin/src/app/`, `ui/` = `web/projects/ui/src/lib/`, `e2e/` = `web/e2e/`.
- Identifiants anglais (ADR-0008, `docs/glossary.md`) ; phrases, libellés et messages en français.
- `label` n'est **jamais** modifié : le fil de l'accueil et les tests existants le lisent (FR-025).

## Phase 1: Setup

- [X] T001 Relire dans l'artifact (lecture seule) `project/BO-Mobile-Journal.dc.html` et `project/BO-PC-Journal.dc.html` ;
  noter tout changement depuis le 2026-12-24 dans `specs/011.1-journal-activite/research.md` (R-10) avant de coder
- [X] T002 Si la PR #66 est fusionnée, fusionner `origin/main` dans la branche ; relever l'état de départ (`./mvnw verify`,
  `npm run build && npm test`) et consigner tout échec déjà présent dans `specs/011.1-journal-activite/quickstart.md`

## Phase 2: Foundational (table, événement, catalogue)

**⚠️ CRITICAL** : les trois stories en dépendent.

- [X] T003 [P] Écrire `test/…/dashboard/AuditLogMigrationTests.java` : une ligne antérieure garde son `label`, a `detail` et
  `changes` nuls et un `search_text` rempli ; une insertion qui ignore les nouvelles colonnes (API précédente) réussit ;
  « 8 500 », « ÉLÈVE » et « النَّقل » deviennent « 8500 », « eleve » et « النقل »
- [X] T004 Créer `api/src/main/resources/db/migration/V011_1__audit_log_details.sql` : fonctions `IMMUTABLE`
  `audit_fold(text)` (NFD, minuscules, retrait de U+0300-036F, U+064B-065F et U+0670, espaces entre chiffres supprimés, y
  compris U+00A0 et U+202F) et `audit_search_text(label, detail, changes)` = repli de `coalesce(detail, label)` et des
  `field`, `from`, `to` ; colonnes `detail text NULL`, `changes jsonb NULL`, `search_text text GENERATED ALWAYS AS (…)
  STORED`. Ajout seul, aucune extension, aucune instruction non transactionnelle
- [X] T005 [P] Créer `api/…/common/ActivityChange.java` (record `field`, `from`, `to`, `masked` ; fabriques `of(field, from,
  to)` et `masked(field)` ; « vrai pour une donnée sensible, un texte long ou une image : `from` et `to` sont `null` » ;
  liste construite en ignorant les valeurs égales) et étendre `api/…/common/ActivityPerformed.java` : composants `detail` et
  `changes`, constructeur à six arguments conservé, `withDetail`, `withChanges`
- [X] T006 Écrire `detail` et `changes` (jsonb, `null` si vide) dans `api/…/common/AuditLogListener.java` ; compléter
  `test/…/common/AuditLogListenerTests.java` (avec et sans détail, valeur arabe, valeur absente)
- [X] T007 [P] Créer `api/…/dashboard/domain/ActivityDomain.java` (dix valeurs et libellés du data-model) et
  `api/…/dashboard/domain/ActivityCatalog.java` : chaque code de l'annexe du data-model avec sa phrase et son domaine ; code
  inconnu → `OTHER`, « a effectué une action » ; codes d'un domaine ; codes dont la phrase contient un mot replié
- [X] T008 Écrire `test/…/dashboard/ActivityCatalogTests.java` (SC-007) : tout littéral de `api/src/main/java` ayant la forme
  d'un code est au catalogue ou dans la liste d'exceptions du test ; aucun code connu en `OTHER` ; phrases non vides, sans
  code technique
- [X] T009 [P] Créer `api/…/members/api/MemberNumbers.java` (`CJD-0009`, ou « un membre » sans numéro) et l'utiliser dans
  `api/…/cards/domain/MembershipCard.java` et `api/…/cards/web/dto/CardDtos.java` à la place de `formatNumber` ; `ModulesTests` reste vert

## Phase 3: User Story 1 — Savoir qui a fait quoi (P2) 🎯 MVP

**Goal** : l'administrateur lit qui a fait quoi, avec l'ancienne et la nouvelle valeur, dans les deux formats.

**Independent Test** : passer un compte d'Éditeur à Trésorier ; en 390 px puis 1440 px, la première ligne montre l'auteur, « a
changé un rôle », le nom, « Éditeur → Trésorier », « Utilisateurs » et une date relative.

### Tests

- [X] T010 [P] [US1] Étendre `test/…/dashboard/AuditLogTests.java` : ordre, action, détail, changements, domaine ; ancienne ligne
  avec `label` en détail (FR-008) ; code inconnu en « Autre » ; compte désactivé nommé ; activité automatique
- [X] T011 [P] [US1] Créer `test/…/dashboard/AuditLogSecurityTests.java` : 401 sans session, 403 éditeur et trésorier sur
  `/api/admin/audit-log` et `/authors` ; aucune route d'écriture (complété en T034 et T041)
- [X] T012 [P] [US1] Créer `test/…/dashboard/ActivityPrivacyTests.java` (FR-005, SC-003) : déclencher chaque type d'activité avec
  un e-mail, un nom et un téléphone de membre, un contenu de message et un bénéficiaire repères ; aucun ne figure dans
  `detail`, `changes`, `search_text` ni `label` (encore renvoyé par l'API), hors texte libre saisi par l'équipe

### Modules : détail et changements

- [X] T013 [US1] Compléter `test/…/auth/AccountManagementTests.java` (nom, ancien et nouveau rôle en français ; statut), puis
  `api/…/auth/domain/UserManagementService.java`, `ProfileService.java` et `api/…/auth/infra/RevocationSessions.java`
- [X] T014 [P] [US1] Connexions (FR-010) : `api/…/auth/domain/LoginService.java`, `LinkConsumptionService.java` et
  `api/…/auth/web/AuthController.java` : « Mot de passe » ou « Lien e-mail », puis `DeviceLabel` s'il est connu ; ni en-tête
  brut ni adresse IP ; tests dans `PasswordLoginTests.java` et `MagicLinkTests.java`
- [X] T015 [P] [US1] Paramètres : `api/…/settings/domain/SettingsService.java`, libellé du champ en détail, valeurs avant et
  après, sans valeur si `sensitive()` ; toujours une activité par paramètre ; `SettingsAuditLogTests.java`
- [X] T016 [P] [US1] Comptes et catégories de caisse : `api/…/cashbook/domain/AccountService.java` (nom, solde d'ouverture,
  statut) et `CategoryService.java` (nom, nom arabe, statut), une activité par enregistrement ; `CashAccountTests.java`,
  `CategoryTests.java`
- [X] T017 [P] [US1] Membres et cotisations : `api/…/members/domain/MemberService.java`, `MemberPhotoService.java`,
  `DueService.java`, `DuePaymentService.java`, `DueScaleService.java` : numéro en détail (FR-006), champs changés d'une fiche
  sans valeur, `member.updated` écrit seulement si un champ sans activité distincte a changé (FR-002, test compris),
  barème par catégorie et délai avec valeurs ; `DueActivityLogTests.java`, `MemberRegistryTests.java`
- [X] T018 [P] [US1] Cartes et rapports : `api/…/cards/domain/CardService.java` (numéro, motif), `api/…/reports/domain/`
  `GrantService.java` (bailleur, titre, montant accordé, dates, référence avec valeurs ; fichier, action et partenaire sans
  valeur), `AllocationService.java`, `TransparencyService.java`, `ExportLog.java` ; `GrantTests.java`,
  `CardRevocationTests.java`
- [ ] T019 [US1] **Après la PR #66** — opérations : `api/…/cashbook/domain/TransactionService.java`, détail « libellé · montant »
  pour chaque activité ; pour une modification, passer à l'événement les changements déjà calculés, bénéficiaire et
  justificatif sans valeur (R-03) ; créer `test/…/cashbook/TransactionActivityTests.java` (deux champs changés, aucun champ
  inchangé, bénéficiaire absent) ; ajouter à la procédure d'effacement de `specs/013.1-detail-operation/data-model.md` la mise
  à jour de `label`, `detail` et `changes` dans `audit_log` (data-model, « Conservation et effacement ») ;
  donner aussi un détail à `cash.export` et aux autres activités de `TransactionService` (FR-003)
- [X] T020 [P] [US1] Actions : `api/…/content/domain/ActionService.java`, titre en détail et champs modifiés d'après
  `RevisionChanges` (titre, lieu, date, année scolaire et mise en avant avec valeurs ; photo, textes longs et résultats sans valeur) ;
  `ActionAuditLogTests.java`
- [X] T021 [P] [US1] Autres contenus : `api/…/content/domain/NewsService.java`, `HeroService.java`, `FindingsService.java`,
  `AboutService.java` : titres et valeurs courtes avec avant / après, textes longs nommés sans être recopiés (FR-002, FR-007) ;
  `NewsAuditLogTests.java`, `HeroAuditLogTests.java`, `FindingsAuditLogTests.java`, `AboutTests.java`
- [X] T022 [P] [US1] Équipe, publics, médias, messages : `api/…/team/domain/TeamService.java` (bureau et partenaires : nom,
  fonction, statut, lien, visibilité avec valeurs, image sans valeur ; publics, `audience.edited` : nom français du public,
  champ et langue modifiés sans les textes), `api/…/media/domain/MediaService.java` (nom du fichier, sans code d'emplacement),
  `api/…/messages/domain/MessageService.java` (rien sur l'expéditeur ni le contenu) ; `BoardMemberTests.java`,
  `PartnerTests.java`, `AudienceTests.java`, `MediaUploadTests.java`, `MessageAdminTests.java`

### Lecture et écran

- [X] T023 [US1] Créer `api/…/dashboard/domain/AuditLogEntry.java` et `AuditLogService.java` (lecture du journal sortie de
  `DashboardService.java`) ; étendre `api/…/dashboard/infra/AuditLogQueries.java` et `web/AuditLogController.java` au schéma
  `AuditLogEntry` du contrat, `label` compris ; `recent()` et `purge()` inchangés
- [X] T024 [P] [US1] Ajouter `activityMoment` et `dayHeading` à `ui/relative-date/relative-date.ts` (R-08 : « hier à 18:40 »,
  « lundi à 09:12 », « 28 sept. 2026 à 16:02 », heure seule sous un jour passé), `relativeDate` inchangée, et la teinte
  `error-soft` (`bg-error-bg text-error`) à `ui/badge/badge.ts` ; tests des deux
- [X] T025 [US1] Créer `admin/pages/activity/activity.models.ts` et adapter `activity.service.ts` au contrat
- [X] T026 [US1] Créer `admin/pages/activity/activity-detail.ts` et son test : détail, puis « champ : ancienne → nouvelle », chaque
  valeur dans son `<bdi>` ; « (vide) » ; « modifié » si `masked` ; champ omis s'il est nul ; « remplacé par » pour le lecteur
  d'écran, flèche décorative
- [X] T027 [US1] Créer `admin/pages/activity/activity-table.ts` (cinq colonnes Quand, Qui, Action, Détail, Domaine) et
  `activity-day-list.ts` (intitulés de jour, prénom, moment et domaine), avec `ui-avatar` et `ui-badge` ; tests Vitest et axe
- [X] T028 [US1] Refaire `admin/pages/activity/activity-page.ts` et `activity-page.spec.ts` : en-tête des planches (sous-titre sur
  ordinateur, « Retour » vers « Plus » au téléphone), signal `wide`, pagination et nombre conservés, filtres actuels gardés
  jusqu'à T038, erreur avec « Réessayer »
- [ ] T029 [US1] Créer `e2e/activity.spec.ts`, mobile et desktop : changement de rôle visible en tête avec les deux rôles ; groupes par
  jour ou tableau ; éditeur et trésorier sans entrée de menu ni accès ; axe et aucun défilement horizontal

**Checkpoint** : US1 utilisable et démontrable seule.

## Phase 4: User Story 2 — Retrouver une activité précise (P2)

**Goal** : filtrer par personne, domaine et période, et rechercher un mot ou un montant.

**Independent Test** : avec deux personnes, trois domaines et plus de 30 jours, chaque filtre seul puis tous ensemble, et un numéro
de carte, donnent la liste et le nombre exacts dans les deux formats.

### Tests

- [X] T030 [P] [US2] Créer `test/…/dashboard/AuditLogSearchTests.java` : casse, accents, arabe vocalisé ; « 8500 » et « 8 500 » ;
  « CJD-0009 2026 », « 8500 9000 » et « 8 500 2026 » trouvés ; « automatique » trouve les activités sans personne ;
  personne et action ; plusieurs mots tous présents ; `%` et `_` pris au sens propre ; filtres cumulés ; ancienne valeur retrouvée
- [X] T031 [P] [US2] Créer `test/…/dashboard/AuditLogFoldTests.java` : le repli Java et `audit_fold` donnent le même résultat sur un
  même jeu de textes (français, arabe, montants, espaces insécables)
- [X] T032 [P] [US2] Étendre `AuditLogTests.java` : personne, domaine, `OTHER`, activités automatiques, jours inclus à l'heure de
  Nouakchott ; 400 pour période inversée, `userId` avec `automatic`, domaine inconnu, `q` de plus de 100 caractères

### Implémentation

- [X] T033 [US2] Créer `api/…/dashboard/domain/AuditLogFilter.java` (validation, messages français) et étendre `AuditLogQueries.java`
  et `AuditLogService.java` : domaine par codes du catalogue ; dans la saisie, ne coller que les groupes de
  milliers, puis découper en mots et replier chacun ; par mot, `search_text LIKE` échappé, ou personne (dont l'auteur
  automatique), ou action (R-04)
- [X] T034 [US2] Exposer `automatic`, `domain`, `q` et `GET /api/admin/audit-log/filters` (personnes, domaines, durées réellement
  configurées) dans `api/…/dashboard/web/AuditLogController.java` ; `/authors` conservée ; compléter `AuditLogSecurityTests.java`
- [X] T035 [P] [US2] Créer `admin/pages/activity/period.ts` et son test (FR-016) : 7 et 30 jours aujourd'hui compris, 3 et 12 mois au
  même jour du mois (fins de mois), tout, période personnalisée ; jours de Nouakchott
- [X] T036 [US2] Créer `admin/pages/activity/activity-filters.ts` et son test : personne (dont « Activités automatiques »), domaine,
  période (30 jours par défaut), du / au si personnalisée, recherche avec courte attente ; empilés au téléphone, en ligne sur
  ordinateur ; zones ≥ 44 px ; « Réinitialiser » seulement si un filtre diffère de l'ouverture (FR-019)
- [X] T037 [US2] Étendre `activity.service.ts` et `activity.models.ts` : nouveaux paramètres et `/filters`
- [X] T038 [US2] Brancher les filtres dans `activity-page.ts` et son test : retour à la première page, réponse périmée ignorée, nombre
  annoncé, « Aucune activité pour ces filtres. » avec réinitialisation, période inversée signalée sans vider la liste, durées de
  conservation réelles en bas de page (FR-014)
- [ ] T039 [US2] Compléter `e2e/activity.spec.ts` : chaque filtre, cumul, recherche, aucun résultat, réinitialisation ; y déplacer le
  test « journal d'activité filtrable » de `e2e/dashboard.spec.ts`

**Checkpoint** : US1 et US2 fonctionnent ensemble.

## Phase 5: User Story 3 — Exporter le journal (P2)

**Goal** : télécharger toutes les activités filtrées ; l'export laisse sa trace.

**Independent Test** : filtre de plus d'une page, export dans les deux formats ; même nombre de lignes que l'écran ; l'export apparaît
en tête du journal.

- [X] T040 [P] [US3] Créer `test/…/dashboard/AuditLogExportTests.java` : toutes les pages et mêmes filtres ; colonnes du contrat ; export
  inscrit avec nombre de lignes, domaine et période, absent de son propre fichier ; texte recherché jamais inscrit ; arabe,
  accents et formule neutralisée ; aucune donnée repère de `ActivityPrivacyTests` dans le fichier (SC-003)
- [X] T041 [US3] Créer `api/…/dashboard/infra/AuditLogCsv.java` (`CsvWriter`, heure de Nouakchott à la seconde, isolats U+2068 / U+2069
  autour de l'arabe) et l'export dans `AuditLogService.java` (même transaction, `audit-log.exported`, type `AUDIT_LOG`) et
  `AuditLogController.java` (`/export.csv`) ; compléter `AuditLogSecurityTests.java` : 401, 403, rien d'inscrit
- [X] T042 [P] [US3] Déplacer `saveBlob` de `admin/pages/cards/cards.service.ts` vers `admin/shared/save-blob.ts` ; adapter
  `cards-page.ts`, `card-panel.ts` et leurs tests
- [X] T043 [US3] Ajouter « Exporter » à `activity-page.ts` et à son test, dans les deux formats : attente indiquée, second envoi empêché,
  indisponible si la liste est vide, échec signalé avec nouvel essai, filtres conservés (FR-022)
- [ ] T044 [US3] Compléter `e2e/activity.spec.ts` : export filtré, nombre de lignes du fichier, trace en tête du journal

**Checkpoint** : les trois stories sont complètes.

## Phase 6: Polish & vérifications

- [X] T045 [P] Créer `test/…/dashboard/AuditLogVolumeTests.java` (SC-004) : 50 000 lignes, page, filtre et recherche en moins de 200 ms
  chacun côté API
- [X] T046 [P] Retirer le mode `exact` de `ui/activity-feed/activity-feed.ts` et de son test ; vérifier que l'accueil est inchangé
- [ ] T047 [P] Ajouter `/admin/activity` à `e2e/widths.spec.ts` (360 à 1920 px, détail long) et à `e2e/admin-lighthouse.spec.ts`
  (accessibilité ≥ 95) ; vérifier le parcours au clavier
- [ ] T048 Tout relancer : `./mvnw verify`, `npm run build && npm test`, garde-fous, E2E mobile et desktop sur une base neuve séparée ;
  suivre `quickstart.md` à la main, mesure de l'écran avec 50 000 lignes comprise (SC-004 : moins de 2 s sur mobile), et y
  consigner les résultats
- [ ] T049 Lancer les revues de `.claude/agents/` : `revue-spec`, `revue-securite` et `revue-a11y-rtl` ; corriger les points bloquants et relancer ; lancer
  `verification-maquette` (mode A) et soumettre son rapport à l'utilisateur sans corriger d'office
- [ ] T050 Passer `specs/011.1-journal-activite/spec.md` à « Implemented », noter dans `specs/011-tableau-de-bord/spec.md` que l'écran du
  journal est remplacé par la 011.1, puis ouvrir la PR (`gh pr create`)

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → US1 → US2 → US3 → Phase 6.** T004 avant T006 ; T005 avant T006 et tous les modules ; T007 avant T008 et T023 ;
  T009 avant T017 et T018.
- **US1** : T010 à T012 d'abord ; T013 à T022 entre eux indépendants ; T023 avant T025 ; T024 à T027 avant T028 ; T029 en dernier.
  `ActivityPrivacyTests` (T012) n'est entièrement vert qu'après T022 et, pour les opérations de caisse, T019.
- **T019** attend la PR #66. Si elle tarde, tout le reste avance ; le scénario 3 de l'US1 reste alors ouvert et la spec n'est pas finie.
- **US2** dépend de l'US1 (liste et page). **US3** ne dépend de l'US2 que par les filtres : l'export fonctionne avec ceux de l'US1.

## Couverture des exigences

- **Accès** — FR-001 : T011, T029, T034, T041.
- **Contenu** — FR-002 : T013 à T022 · FR-003, FR-009 : T007, T008, T023 · FR-004 : T013 · FR-005, FR-006 : T009, T012, T017 ·
  FR-007 : T020 à T022 · FR-008 : T003, T010 · FR-010 : T014.
- **Consultation** — FR-011, FR-013 : T023, T027, T028 · FR-012 : T024 · FR-014 : T034, T038.
- **Filtres** — FR-015, FR-016 : T032 à T038 · FR-017 : T030, T031, T033 · FR-018 : T036, T039, T043 · FR-019 : T036.
- **Export** — FR-020, FR-021 : T040, T041 · FR-022 : T043.
- **Accessibilité et formats** — FR-023, FR-024 : T026, T027, T029, T036, T047.
- **Non-régression** — FR-025 : T005, T023, T046, T048.

## Parallel Examples

- **Phase 2** : T003, T005, T007 et T009.
- **US1** : T010, T011 et T012 ; puis T014 à T018 et T020 à T022 (un module chacun) ; T024 pendant T023.
- **US2** : T030, T031 et T032 ; T035 pendant T033.
- **US3** : T040 et T042. **Phase 6** : T045, T046 et T047.

## Implementation Strategy

1. **MVP** : phases 1 et 2, puis US1. Le journal répond déjà à « qui a changé ce rôle ? ». S'arrêter et vérifier.
2. **US2**, puis **US3** : chacune livrable et démontrable seule.
3. Un commit par tâche ou groupe cohérent (`feat(011.1): …`) ; cocher ici et sur la carte Trello au fur et à mesure.
