# Recherche — SPEC 025 : données de démonstration chargées par migration

Chaque décision suit le format : Décision / Raison / Alternatives écartées.

## R-01 — Une seconde instance Flyway, avec son propre historique

- **Décision** : les lots de démonstration sont appliqués par une **seconde instance Flyway** (bean `demoFlyway`),
  distincte de celle de Spring Boot : emplacement `classpath:db/demo`, table d'historique `flyway_demo_history`,
  `baselineOnMigrate=false`, `outOfOrder=true`, `group=true`. Elle s'exécute **après** la migration de structure.
- **Raison** : FR-006 et la clarification 2 exigent un historique de structure identique en démonstration et en
  production. Mêler les lots de démo à `db/migration` les inscrirait dans `flyway_schema_history` et ferait diverger
  les numéros de version entre environnements (une version « démo » sautée en production casse `validate`).
  Une table distincte rend les deux historiques indépendants : ajouter ou retirer un lot n'affecte jamais la production.
- **Alternatives écartées** :
  - `R__demo.sql` dans `db/migration` (spec technique §14) : rejoué à chaque modification du fichier, il écrase les
    modifications à la main (contraire à FR-007, clarification 1) et s'inscrit dans l'historique de production.
  - Emplacement supplémentaire ajouté à `spring.flyway.locations` sous profil : même historique (FR-006 violé).
  - `ApplicationRunner` qui exécute du SQL maison : réinvente le suivi des lots déjà appliqués que Flyway fournit.

## R-02 — Lots versionnés appliqués une seule fois, jamais d'écrasement

- **Décision** : lots `V<spec>_<n>__<objet>.sql` (ex. `V020_1__settings.sql`, `V020_2__actions.sql`), chacun appliqué une
  fois. Toute insertion porte `ON CONFLICT DO NOTHING` (clé primaire UUID fixe ou clé naturelle) ; aucune instruction
  `UPDATE` ni `DELETE` sur une ligne qui n'a pas été créée par le même lot. Corriger un contenu livré = nouveau lot ou
  remise à zéro.
- **Raison** : clarifications 1 et 5 ; US1-2 et US1-3 ; SC-003.
- **Alternatives écartées** : migrations répétables (`R__`) — voir R-01 ; somme de contrôle ignorée
  (`validateOnMigrate=false`) — masquerait les lots modifiés par erreur. On garde `validateOnMigrate=true` : modifier
  un lot déjà appliqué fait échouer le démarrage, avec un message qui invite à écrire un nouveau lot.

## R-03 — Identifiants fixes

- **Décision** : chaque ligne de démonstration a un UUID v7 **figé dans le lot** (généré une fois, écrit en clair),
  pour que les lots suivants puissent s'y référer (photo d'une action, membre d'une caisse) et pour l'idempotence
  (`ON CONFLICT (id) DO NOTHING`).
- **Raison** : règle `base-de-donnees.md` (UUID v7) ; références stables entre lots.
- **Alternatives écartées** : `gen_random_uuid()` dans le lot — non référençable par un lot ultérieur.

## R-04 — Photos : migration Java qui passe par le module médias

- **Décision** : les photos sont chargées par des **migrations Java** (`BaseJavaMigration`) déclarées comme beans
  Spring et passées à `demoFlyway` par `javaMigrations(...)`. Elles appellent un point d'entrée nouveau du module
  médias, `MediaApi.importDemo(InputStream, originalName, slot, altFr, altAr, UUID id)`, qui réutilise le traitement
  de `MediaService` (contrôle de type et de dimensions, variantes WebP/JPEG, original privé) **sans** la limite
  d'envois par minute ni le contrôle de rôle, et sous un auteur système (`user_id` nul dans le journal, type
  `demo`). Les fichiers source sont recopiés de `docs/design/images/` vers `api/src/main/resources/db/demo/images/`
  (1,8 Mo, 19 fichiers).
- **Raison** : FR-008, US3, SC-005 ; c'est l'objection de la SPEC 020 (variantes figées) levée par l'hypothèse
  « Photos » de la spec.
- **Alternatives écartées** :
  - Variantes pré-calculées dans le dépôt : se désynchronisent dès que la SPEC 003 change ses formats.
  - Appel HTTP à l'API depuis la migration : l'API n'écoute pas encore au moment des migrations.
- **Transaction unique (analyse T1)** : `demoFlyway` reçoit la source de données enveloppée dans un
  `TransactionAwareDataSourceProxy`, et `migrate()` est appelé dans un `TransactionTemplate` de Spring. Flyway,
  JPA et `MediaService` partagent ainsi la même connexion et la même transaction : un échec annule lots SQL, lignes
  de médias et lignes de contrôle ensemble.
  Correction du 2026-12-25 : Flyway validait lui-même (`commit`, `setAutoCommit`) avant le contrôle final ;
  `SpringCommitDataSource` ignore ces appels dans la transaction du chargement.
- **Point d'attention** : le traitement écrit des fichiers hors transaction. En cas d'échec d'un lot, la transaction
  est annulée et `MediaService` supprime déjà les fichiers écrits par son `afterCompletion` (aucun orphelin) ; FR-010
  tenu.

## R-05 — Mode démonstration et garde de production

- **Décision** : propriété `cjd.demo.mode` (booléen, défaut `false`), liée à la variable `CJD_DEMO_MODE` déjà posée
  par `infra/compose.staging.yml`. La configuration `DemoConfig` (`@ConditionalOnProperty("cjd.demo.mode")`) crée
  `demoFlyway`. Une garde, `DemoModeGuard` (`EnvironmentPostProcessor`), lève une erreur **avant** la création du
  contexte si `cjd.demo.mode=true` et que le profil `prod` est actif : « Mode démonstration refusé sous le profil
  prod (SPEC 025, FR-005) ». Autorisé sous `dev`, `staging` et sans profil (tests, poste local).
- **Raison** : FR-002, FR-005, clarification 3. Le `EnvironmentPostProcessor` échoue avant tout accès à la base.
- **Alternatives écartées** : liste blanche de profils (`dev`, `staging` seuls) — le poste local tourne aujourd'hui
  sans profil ; la refuser casserait `demo-local`. Le refus sous `prod` suffit à SC-004.

## R-06 — Ordre : structure puis démonstration ; pas pendant `migrate`

- **Décision** : `demoFlyway.migrate()` est appelé par un `FlywayMigrationInitializer` dédié qui `@DependsOn`
  l'initialiseur de Spring Boot. Il ne s'exécute pas quand `cjd.command` est posé (`migrate`, `create-admin`) : la
  commande `migrate` de la SPEC 012 reste « structure seule ».
- **Raison** : edge case « migration de structure puis données » ; contrat de commandes de la SPEC 012 inchangé.
  En recette, `deploy-staging.sh` lance `migrate` puis `up` : la démo se charge au `up`.

## R-07 — Contenu : traduction de `scripts/demo/data.mjs`

- **Décision** : les lots SQL reprennent **exactement** `scripts/demo/data.mjs` et les appels de `seed-demo.mjs`
  (paramètres, accroche, constat, actions, à propos, bureau, partenaires, publics, messages, actualités, caisse,
  rapports, trésorier de démonstration). Un lot par spec d'origine. Les champs absents de la maquette restent nuls
  (`[À CONFIRMER]`, FR-004). Le compte « trésorier de démonstration » est créé (rôle trésorier, sans mot de passe),
  mais aucun administrateur (hypothèse « Compte administrateur »).
- **Raison** : FR-003, SC-001 (même résultat que le script) ; Out of Scope « changement du contenu ».
- **Contrôle** : un test compare, sur base vide, le nombre d'actions, membres, partenaires, médias, actualités,
  écritures de caisse à ceux attendus (liste dans `data-model.md`).

## R-08 — Respect des règles métier (FR-009)

- **Décision** : les contraintes SQL existantes (NOT NULL, CHECK, triggers de la caisse V013_2) s'appliquent d'office.
  Les règles portées seulement par le code Java (publication complète FR/AR, texte alternatif FR obligatoire pour
  publier) sont vérifiées après le chargement par `DemoDataCheck`, qui relit le contenu par les services publics
  (`PublishableContent`) et nomme le contenu fautif : échec du démarrage au premier chargement, simple avertissement
  ensuite (la base contient alors des saisies du backoffice). Il s'exécute après `migrate()`, dans la transaction Spring qui englobe le chargement (R-04) : il voit les lignes insérées par les
  lots, et son échec au premier chargement annule tout.
- **Raison** : FR-009, FR-010 (base laissée dans son état précédent, donnée nommée).
- **Alternative écartée** : faire passer tout le contenu par les services Java — revient au script par l'API.

## R-09 — Remise à zéro

- **Décision** : rien dans l'application. Local : `docker compose -f infra/compose.dev.yml down -v` (supprime aussi
  `data/media` local via une étape documentée). Recette : workflow `staging-reset.yml` existant (SPEC 024).
- **Raison** : FR-011, clarification 4.

## R-10 — Retrait du script

- **Décision** : supprimer `scripts/seed-demo.mjs` et `scripts/demo/` ; garder `scripts/lib/client.mjs` (utilisé par
  `infra/tests/restore-access.mjs`). Mettre à jour CLAUDE.md (tableau des commandes), skill `demo-local`
  (`scripts/start-demo.sh` : plus d'étape seed, API lancée avec `CJD_DEMO_MODE=true`),
  `docs/exploitation.md`, `docs/runbooks/recette.md`, le commentaire « à aligner » de `compose.staging.yml`, et la
  spec technique §14 (`R__demo.sql` → lots versionnés, historique distinct).
- **Raison** : FR-012.

## R-11 — Écarts d'implémentation (2026-12-14)

Constatés en implémentant ; ils précisent R-01 à R-08 sans en changer le principe.

- **Historique** : `baselineOnMigrate=true`, `baselineVersion=0` — la base a déjà sa structure quand la démonstration
  démarre ; Flyway refuserait sinon d'ouvrir un second historique sur un schéma non vide.
- **Médias** : une seule migration Java, `V001_2__DemoMedia`, importe les 21 photos et logos (et le logo du club par
  `SettingsApi.importDemoLogo`) avant les lots de contenu. L'entité `Media` génère son UUID v7 : les lots retrouvent
  donc un média par son nom et son emplacement (fonction SQL `demo_media(nom, emplacement)`, lot `V001_1`) au lieu
  d'un UUID figé. Les autres lignes gardent des UUID figés (R-03). La classe `DemoIds` n'est pas nécessaire : les tests
  comptent directement.
- **Contenus uniques déjà présents** (paramètres, accroche, constat, « Qui sommes-nous », publics) : les lignes existent
  dès la structure, vides. Le lot les remplit par `UPDATE … WHERE` encore vide ; une saisie à la main n'est jamais
  écrasée (clarification 5).
- **Auteurs** : un compte « [DÉMO] Auteur des données » **désactivé** (ne peut pas se connecter) signe les données ; le
  « [DÉMO] Trésorier » saisit les dépenses que l'auteur valide. Aucun administrateur n'est créé.
- **Dates** : relatives à aujourd'hui (fonctions `demo_fiscal_year()`, `demo_this_month(jour)`), comme le script.
- **Justificatifs de caisse** : non repris (fichiers privés sans intérêt pour la démonstration) ; les 16 dépenses
  restent, sans pièce jointe.
- **Base déjà remplie** : si la base a du contenu mais aucun historique de démonstration (ancien script, vraies
  données), le chargement est refusé avec une demande de remise à zéro — sinon il créerait des doublons.
- **Contenu** : les lots ont été générés une fois à partir d'une base remplie par l'ancien script (mêmes textes, mêmes
  nombres : 8 actions, 6 membres du bureau, 3 partenaires, 3 actualités, 3 messages, 3 membres, 34 opérations,
  21 médias), puis relus.
- **Tests** : `cjd.demo.locations` (défaut `classpath:db/demo`) permet aux tests d'ajouter un lot invalide, ajouté ou
  modifié.
- **Contrôle final** (R-08) : `DemoDataCheck`, appelé après `migrate()` dans la même transaction (bloquant au premier chargement, simple avertissement ensuite), en SQL (alt FR des médias publiés,
  action, accroche, constat, portrait du bureau), pas une relecture par `PublishableContent`. Le reste des règles est
  porté par les contraintes de la base.
- **Message d'échec** : celui de Flyway, préfixé « Démonstration : échec du chargement : » ; il nomme le script.
- **Revue sécurité** : liste fermée des profils (dev, staging, aucun) ; `importDemo` / `importDemoLogo` refusées hors
  mode démonstration ; trésorier de démonstration désactivé.
- **tasks.md** : T005, T006, T008, T012, T014-T017, T024, T026, T028, T031-T035 décrivent le plan initial ; ce qui a été
  construit est décrit ici.
