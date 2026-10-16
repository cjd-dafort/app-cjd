---

description: "Tâches de la SPEC 002 — Paramètres du site"
---

# Tasks: Paramètres du site

**Input**: documents de `/specs/002-parametres-site/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/parametres-api.yaml, quickstart.md

**Prerequisites**: plan.md et spec.md (présents), constitution v1.0.0, SPEC 001 livrée (sessions, rôle `ADMIN`, journal)

**Tests**: INCLUS — la constitution (principe IX) exige qu'« un scénario d'acceptation devienne un test automatisé ». Écrire chaque test avant son implémentation et vérifier qu'il échoue. La table scénarios → tests est dans `quickstart.md`.

**Organization**: tâches groupées par user story ; chaque story est livrable et testable seule (voir « Dépendances »).

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- **[Story]** : US1 à US5 (voir spec.md)
- Paquet Java racine : `api/src/main/java/mr/cjd/site/` (abrégé `site/`) ; tests : `api/src/test/java/mr/cjd/site/` (abrégé `test/`)
- Front admin : `web/projects/admin/src/app/` (abrégé `admin/`) ; front site : `web/projects/site/src/app/` (abrégé `site-web/`)
- Noms métier en français, mots-clés techniques en anglais ; commentaires et messages en français
- Les tests d'intégration héritent de `AuthIntegrationTest` (PostgreSQL 18 + Mailpit, `sessionOuverte("ADMIN")`, `sessionOuverte("EDITEUR")`, `ClientHttp`)

## Phase 1: Setup

**Purpose**: dépendances et configuration de base

- [x] T001 Ajouter à `api/pom.xml` les dépendances `org.springframework.boot:spring-boot-starter-cache` et `com.github.ben-manes.caffeine:caffeine` (prévues par la spec technique §7.3, listées dans plan.md « Dépendances à valider » ; versions gérées par le BOM Spring Boot). Aucune autre dépendance, aucune dépendance front.
- [x] T002 [P] Compléter `api/src/main/resources/application.yml` : cache `parametres-public` (Caffeine), `spring.servlet.multipart.max-file-size: 2MB` et `max-request-size: 3MB`, propriété `cjd.medias.racine: ${CJD_MEDIAS_RACINE:./data/media}` (variable déjà définie dans `infra/compose.yml`) et `cjd.medias.url-base: ${CJD_MEDIAS_URL_BASE:/media}`
- [x] T003 [P] Créer les dossiers vides `site/parametres/{api,web,domaine,infra}/`, `site/medias/{api,infra}/`, `admin/pages/parametres/`, `site-web/parametres/`, `site-web/composants/numero-don/` (avec `package-info.java` portant `@org.springframework.modulith.NamedInterface("api")` pour `site/parametres/api/` et `site/medias/api/`)

---

## Phase 2: Foundational (bloque toutes les stories)

**Purpose**: schéma, catalogue, lecture/écriture générique, cache, stockage médias — ce que les 5 stories partagent

**⚠️ CRITICAL**: aucune story ne démarre avant la fin de cette phase

### Base de données

- [x] T004 Créer `api/src/main/resources/db/migration/V002__parametres.sql` (une seule migration, jamais modifiée une fois commitée) : table `parametre` avec `cle text PRIMARY KEY`, `groupe text NOT NULL CHECK IN ('DONS','CONTACT','ASSOCIATION','RESEAUX')`, `type text NOT NULL CHECK IN ('TELEPHONE','EMAIL','URL','TEXTE','DATE','IMAGE')`, `obligatoire boolean NOT NULL`, `sensible boolean NOT NULL DEFAULT false`, `repere text NOT NULL`, `valeur text NULL` (« NULL = vide ; jamais de chaîne d'espaces » : `CHECK (valeur IS NULL OR btrim(valeur) <> '')`), `modifie_par uuid NULL REFERENCES utilisateur(id)`, `modifie_le timestamptz NULL` ; puis les **17 lignes du catalogue de data-model.md** avec `valeur = NULL`, mêmes clés, groupes, types, obligatoire, sensible et repères (aucune valeur réelle, aucun numéro, aucune adresse)
- [x] T005 [P] Test `test/parametres/MigrationV002Tests.java` : la migration s'applique sur base vide ; la table contient 17 lignes dont 15 obligatoires et 3 sensibles (`email_public`, `email_destinataire_messages`, `logo`) ; toutes les valeurs sont `NULL` ; le `CHECK` rejette une valeur d'espaces
- [x] T006 Adapter `test/auth/AuthIntegrationTest.java` (`remiseAZero`) : avant `delete from utilisateur`, exécuter `update parametre set valeur = null, modifie_par = null, modifie_le = null` (la clé étrangère `modifie_par` ferait sinon échouer la suppression des comptes dans tous les tests d'authentification)

### Domaine

- [x] T007 [P] Créer dans `site/parametres/domaine/` les énumérations `GroupeParametre` (`DONS`, `CONTACT`, `ASSOCIATION`, `RESEAUX`) et `TypeParametre` (`TELEPHONE`, `EMAIL`, `URL`, `TEXTE`, `DATE`, `IMAGE`)
- [x] T008 Créer `site/parametres/domaine/CleParametre.java` : énumération des 17 clés portant groupe, type, obligatoire, sensible, repère, libellé français du champ (pour le journal), indicateur public et langue éventuelle (`fr`/`ar`) — exactement le tableau de data-model.md (R-02)
- [x] T009 Créer l'entité `site/parametres/domaine/Parametre.java` (colonnes de `V002`, `valeurNormalisee()`, méthode métier `aCompleter()` : obligatoire ET valeur nulle, vide ou de la forme `[…]` — R-09) et `site/parametres/infra/ParametreRepository.java` (JPA)
- [x] T010 [P] Test `test/parametres/CatalogueTests.java` : `CleParametre` et les lignes de `parametre` sont identiques (clé, groupe, type, obligatoire, sensible, repère) ; test unitaire de `Parametre.aCompleter()` (NULL, vide, `[À CONFIRMER]`, vraie valeur, champ facultatif)
- [x] T011 Définir l'interface `site/parametres/domaine/NormaliseurValeur.java` (entrée texte brute → valeur normalisée ou `ErreurChamp`, plus avertissement éventuel) et le registre `Normaliseurs` choisissant l'implémentation par `TypeParametre` ; une valeur vide ou d'espaces donne « vide » sans erreur (R-08)

### Stockage médias (ADR-0003)

- [x] T012 [P] Créer `site/medias/api/StockageMedias.java` (interface de l'ADR-0003 : `enregistrer(cle, contenu, typeMime)`, `lire(cle)`, `supprimer(cle)`, `urlPublique(cle)`) et `site/medias/infra/StockageMediasFichiers.java` (racine `cjd.medias.racine`, refus de toute clé contenant `..` ou commençant par `/`, URL = `cjd.medias.url-base` + `/` + clé) ; test `test/medias/StockageMediasFichiersTests.java` (aller-retour, suppression, clé malveillante refusée)
- [x] T013 [P] Créer `site/commun/Langue.java` (énumération `FR`, `AR`, méthode `depuis(String)` acceptant `fr`/`ar` en minuscules et levant `ErreurApi` 400 « Langue inconnue » sinon) et son test `test/commun/LangueTests.java` ; `commun` est un module ouvert, `publique` et `messages` pourront la réutiliser
- [x] T014 [P] Étendre l'API du module `auth` : interface `site/auth/api/NomsUtilisateurs.java` (`Map<UUID, String> noms(Collection<UUID> ids)`, nom d'affichage uniquement, jamais l'e-mail) et son implémentation dans `site/auth/infra/` ; test `test/auth/NomsUtilisateursTests.java` (identifiants connus et inconnus) ; `ModulesTests` doit rester vert (le module `parametres` ne lit jamais les tables de `auth`)

### Lecture publique, cache, API entre modules

- [x] T015 Créer `site/parametres/infra/CachePublic.java` (cache Caffeine `parametres-public`, une entrée par langue, méthode `vider()`) et `site/parametres/domaine/ParametresService.java` : `lire()` (tous les paramètres, groupés, pour l'administration, avec le nom de l'auteur de la dernière modification obtenu par `NomsUtilisateurs`, T014), `lirePublics(Langue)` (`Langue` : T013) (règles de R-10 : valeur ou repère, facultatif vide omis, paramètres bilingues résolus dans la langue, `email_destinataire_messages` jamais inclus), `champsACompleter()` ; l'éviction du cache se fait **après validation de la transaction** (`TransactionalEventListener` `AFTER_COMMIT`, R-04)
- [x] T016 [P] Créer `site/parametres/api/ParametresApi.java` (interface) et son implémentation : `Optional<String> destinataireMessages()`, `int champsACompleter()`, `ParametresPublics publics(Langue)` (`Langue` : T013` ; DTO `record` publics `ParametresPublics` et `ValeurPublique` dans le même package `api` (R-11)
- [x] T017 Créer `site/parametres/web/ParametresPublicsController.java` : `GET /api/public/parametres?lang=fr|ar` converti par `Langue.depuis(String)` (T013 ; 400 si `lang` absent ou inconnu), en-tête `Cache-Control: public, max-age=30`, aucun accès à la session ; vérifier dans `site/commun/SecuriteConfig.java` que `/api/public/**` est bien ouvert sans session

**Checkpoint**: la base porte le catalogue et l'API publique répond avec des repères partout ; les stories peuvent commencer.

---

## Phase 3: User Story 1 — Renseigner les numéros de don (Priority: P1) 🎯 MVP

**Goal**: un administrateur saisit Bankily, Masrvi et le bénéficiaire ; le site public les expose dans la minute avec bouton « Copier le numéro ».

**Independent Test**: saisir un numéro Bankily valide, enregistrer, le lire dans `GET /api/public/parametres` et dans le composant `numero-don`.

### Tests (à écrire d'abord)

- [x] T018 [P] [US1] Test unitaire `test/parametres/NormaliseurTelephoneTests.java` : `22 33 44 55`, `22-33-44-55`, `+222 22 33 44 55`, `00222…` (refusé), 7 chiffres (« Le numéro doit contenir 8 chiffres »), 9 chiffres, lettres, premier chiffre 1 (« Le numéro doit commencer par 2, 3 ou 4 »), chaîne vide (= vide)
- [x] T019 [P] [US1] Test d'intégration `test/parametres/DonsTests.java` (un test par scénario, noms de quickstart.md) : `unNumeroBankilyVideAfficheSonRepereSurLApiPublique`, `unNumeroMasrviVideAfficheSonRepere`, `unNumeroEnregistreEstVisibleSurLApiPubliqueImmediatement` (valeur 8 chiffres + `affichage` groupé, cache vidé), `lesReponsesPubliquesPortentCacheControlMaxAge30` (en-tête `Cache-Control: public, max-age=30`, dérogation documentée dans plan.md), `unNumeroSansHuitChiffresEstRefuseEtRienNEstEcrit` (422, `erreurs[0].champ = don_bankily`, message exact, base inchangée)
- [x] T020 [P] [US1] Test d'intégration `test/parametres/EnregistrementLotTests.java` : `unLotAvecUneErreurNEcritRien` (une clé valide + une invalide → 422, la valide n'est pas écrite, FR-009) ; `uneCleInconnueEstRefusee` ; `la cle logo est refusee dans le PUT` ; `deuxEnregistrementsSimultanesLeDernierGagne` (deux administrateurs enregistrent la même clé en parallèle : la valeur finale est celle du dernier, aucune erreur, et chaque enregistrement émet son événement de journal — assertion sur `journal` complétée par le test US5) ; `modifie_par` et `modifie_le` renseignés seulement pour les clés réellement modifiées
- [x] T021 [P] [US1] Tests d'autorisation `test/parametres/AutorisationsParametresTests.java` : 401 sans session et 403 pour un Éditeur sur `GET`/`PUT /api/admin/parametres` ; 403 sans jeton CSRF sur le `PUT` (le test générique `AutorisationsTests` couvre aussi les routes ajoutées ; le vérifier vert)
- [x] T022 [P] [US1] Fournir l'utilitaire d'accessibilité du site : `web/projects/site/src/app/testing/axe.ts`, mêmes règles que `admin/testing/axe.ts` (WCAG 2.2 AA) ; utilisé par T023
- [x] T023 [P] [US1] Test de composant `site-web/composants/numero-don/numero-don.spec.ts` (Vitest) : affiche `XX XX XX XX` ; le bouton « Copier le numéro » (cible ≥ 44 px, `min-h-11`) copie les 8 chiffres sans espaces et affiche la confirmation ; libellés lus depuis Transloco en FR **et** AR ; valeur vide → repère seul, sans bouton ; aucun lien `tel:` ni lien vers une application (FR-014) ; test axe (utilitaire : T022)

### Implémentation

- [x] T024 [US1] Implémenter `NormaliseurTelephone` (`site/parametres/domaine/`) : retirer tout sauf les chiffres, retirer le préfixe `222` si 11 chiffres, exiger « 8 chiffres », premier chiffre 2, 3 ou 4, stocker les 8 chiffres ; messages exacts de R-08 ; fournir `grouper(String)` → `XX XX XX XX` ; enregistrer dans `Normaliseurs`
- [x] T025 [US1] Implémenter `NormaliseurTexte` (`site/parametres/domaine/`) : `strip()`, vide ou espaces seuls = vide, « 200 caractères max (siège 300) », message « Texte trop long (200 caractères maximum) » ; enregistrer dans `Normaliseurs`
- [x] T026 [US1] Implémenter `ParametresService.enregistrer(Map<String,String> valeurs, UUID acteur)` : valider toutes les clés (connue, pas `IMAGE`) et normaliser **avant** toute écriture ; lever `ErreurApi` 422 avec `erreurs[]` par clé si au moins une est invalide ; une transaction ; mettre à jour `modifie_par`/`modifie_le` pour les seules valeurs modifiées ; publier l'événement d'éviction du cache ; dernier enregistrement gagnant (pas de `@Version`, R-03) ; tout type sans normaliseur enregistré (URL, e-mail, date tant que US2 n'est pas livrée) est refusé en 422 « Ce type de champ n'est pas encore pris en charge », avec un test dans `EnregistrementLotTests`
- [x] T027 [US1] Créer `site/parametres/web/ParametresAdminController.java` (`@PreAuthorize("hasRole('ADMIN')")`) : `GET /api/admin/parametres` (groupes, `ParametreAdmin` avec `modifiePar` = nom fourni par `NomsUtilisateurs`, `champsACompleter`) et `PUT /api/admin/parametres` (`LotValeurs` → `ResultatEnregistrement`), DTO `record` dans `site/parametres/web/dto/` conformes à `contracts/parametres-api.yaml`
- [x] T028 [US1] Créer `admin/pages/parametres/parametres.models.ts` et `parametres.service.ts` (`GET`/`PUT`, signaux `groupes` et `champsACompleter`) ; types alignés sur `contracts/parametres-api.yaml`
- [x] T029 [US1] Créer l'écran `admin/pages/parametres/parametres.ts|html` : mise en page mobile 390 px, section repliable « Dons par mobile » (Bankily, Masrvi, bénéficiaire), Reactive Forms typés, un seul bouton « Enregistrer » collant en bas (`min-h-11`), n'envoie que les valeurs modifiées, erreur sous le champ avec `aria-describedby` et focus sur la première en erreur, saisie conservée en cas d'échec (SC-006), utilitaires CSS logiques uniquement ; relire d'abord l'écran « BO · Paramètres » de `docs/design/ecrans` et en noter les écarts éventuels (repères, libellés) dans `plan.md`
- [x] T030 [US1] Ajouter dans `admin/app.routes.ts` la route `parametres` (`roleGuard('ADMIN')`, titre « Paramètres · Backoffice C.J.D. », composant chargé à la demande) **à côté** de `parametres/utilisateurs` existante, et dans `admin/pages/accueil/accueil.ts` un lien « Paramètres du site » visible pour l'administrateur
- [x] T031 [P] [US1] Test de l'écran `admin/pages/parametres/parametres.spec.ts` : l'erreur 422 s'affiche sous le bon champ sans perdre le reste de la saisie ; bouton collant présent ; test axe ; un Éditeur est redirigé avec « Accès réservé aux administrateurs »
- [x] T032 [P] [US1] Créer `site-web/parametres/formats.ts` (fonction pure `grouperNumero`, testée dans `formats.spec.ts`) et `site-web/parametres/parametres.service.ts` (lecture de `/api/public/parametres?lang=` côté serveur et navigateur, `TransferState`, aucune valeur par défaut inventée ; les clés lues sont celles de « Clés de la réponse publique » dans `contracts/parametres-api.yaml`)
- [x] T033 [US1] Créer le composant `site-web/composants/numero-don/numero-don.ts|html` (`input()` : valeur et repère ; bouton « Copier le numéro » qui utilise le presse-papiers dans `afterNextRender`/événement, jamais côté serveur) et ajouter `don.copier` et `don.copie` à `web/projects/site/src/i18n/fr.json` **et** `ar.json` (libellé arabe à faire valider par le bureau : marquer la clé dans la description de PR)
- [x] T034 [US1] Parcours E2E `web/e2e/parametres.spec.ts` (Playwright, 390 px) : se connecter en administrateur, saisir Bankily et Masrvi, enregistrer, relire l'API publique ; refus d'un numéro à 7 chiffres avec le message exact ; mesure indicative < 2 min (SC-001)

**Checkpoint**: US1 livrable seule — les numéros de don s'enregistrent, se lisent et s'affichent.

---

## Phase 4: User Story 2 — Coordonnées, identité et réseaux (Priority: P1)

**Goal**: tenir à jour téléphones, e-mail public, siège, nom, récépissé, date de création, logo, Facebook, LinkedIn, YouTube.

**Independent Test**: modifier le téléphone principal et obtenir un lien WhatsApp à jour ; vider YouTube et le voir disparaître de l'API publique.

### Tests (à écrire d'abord)

- [x] T035 [P] [US2] Tests unitaires `test/parametres/NormaliseurUrlTests.java` (sans schéma → `https://`, `javascript:` et `ftp:` refusés, 300 caractères max, avertissement si domaine incohérent : Facebook ↔ `facebook.com`/`fb.com`/`fb.me`, LinkedIn ↔ `linkedin.com`/`lnkd.in`, YouTube ↔ `youtube.com`/`youtu.be`), `NormaliseurEmailTests.java` (minuscules, 254 caractères, « Adresse e-mail invalide ») et `NormaliseurDateTests.java` (`AAAA-MM-JJ`, futur refusé, « Date invalide »)
- [x] T036 [P] [US2] Test d'intégration `test/parametres/CoordonneesTests.java` : `lePremierTelephoneEstExposeALApiPublique`, `youtubeVideEstAbsentDeLApiPublique`, `unChampObligatoireVideAfficheSonRepere` (e-mail public), `uneUrlSansSchemaEstCompleteeEtUnDomaineIncoherentDonneUnAvertissement` (200 + `avertissements[]`, valeur enregistrée), `nomEtSiegeSontResolusDansLaLangueDemandee` (lang=fr vs ar, repère si vide), `aucunRepereQuandTousLesObligatoiresSontRenseignes` (SC-002 sur la réponse publique)
- [x] T037 [P] [US2] Test d'intégration `test/parametres/LogoTests.java` : `unLogoValideEstReencodeEtRedimensionne` (PNG 2000×1000 → PNG 1024 px, métadonnées absentes, URL publique renvoyée, ancien fichier supprimé), `unLogoNonImageOuTropLourdEstRefuseEtLAncienEstConserve` (texte renommé `.png` → 422 ; 3 Mo → 413 ; un JPEG valide est accepté ; un SVG est refusé), 401/403 comme les autres routes admin
- [x] T038 [P] [US2] Test unitaire `site-web/parametres/formats.spec.ts` : `lienWhatsApp('22334455')` = `https://wa.me/22222334455` ; valeur vide → `null` (lien masqué, FR-010) ; `grouperNumero` ; seules les URL `https://` sont rendues liens

### Implémentation

- [x] T039 [P] [US2] Implémenter `NormaliseurUrl`, `NormaliseurEmail` et `NormaliseurDate` dans `site/parametres/domaine/` (règles et messages de R-08, `jakarta.validation` pour l'e-mail) et les enregistrer dans `Normaliseurs` ; l'avertissement de domaine est renvoyé sans bloquer
- [x] T040 [US2] Étendre `ParametresService.enregistrer` pour renvoyer les `avertissements[]` et brancher l'ensemble des normaliseurs ; `ResultatEnregistrement` complet (paramètres modifiés, compteur, avertissements)
- [x] T041 [US2] Implémenter `site/parametres/infra/TraitementLogo.java` : vérifier les octets magiques (PNG, JPEG uniquement), lire avec `ImageIO`, réduire le plus grand côté à 1024 px, réencoder en PNG (métadonnées supprimées), rejeter ce qui n'est pas une image lisible (R-05)
- [x] T042 [US2] Ajouter `POST /api/admin/parametres/logo` (multipart, champ `fichier`, `@PreAuthorize("hasRole('ADMIN')")`) dans `ParametresAdminController` : traiter, enregistrer `logo/<uuid>.png` via `StockageMedias`, mettre la clé dans `logo`, supprimer l'ancien fichier **après validation de la transaction**, 413 au-delà de 2 Mo, 422 pour un fichier invalide ; l'API publique renvoie `StockageMedias.urlPublique(cle)` pour `logo`
- [x] T043 [US2] Compléter l'écran `admin/pages/parametres/parametres.ts|html` : sections repliables « Contact », « Association » (avec sélecteur de logo : aperçu, taille et formats annoncés, erreur claire) et « Réseaux et notifications » ; affichage des avertissements après enregistrement ; `admin/pages/parametres/parametres.service.ts` : envoi multipart du logo ; mettre à jour `parametres.spec.ts`
- [x] T044 [US2] Ajouter à `site-web/parametres/formats.ts` la fonction pure `lienWhatsApp` (T038) ; ne pas l'insérer dans les pages (SPEC 004/008)
- [x] T045 [US2] Parcours E2E dans `web/e2e/parametres.spec.ts` : modifier le téléphone principal puis relire l'API publique ; vider YouTube

**Checkpoint**: US1 + US2 fonctionnent indépendamment.

---

## Phase 5: User Story 3 — Destinataire des messages (Priority: P1)

**Goal**: choisir l'adresse qui reçoit la copie des messages du formulaire (l'envoi lui-même est fait par la SPEC 009).

**Independent Test**: changer l'adresse ; `ParametresApi.destinataireMessages()` renvoie la nouvelle ; elle n'apparaît jamais côté public.

- [x] T046 [P] [US3] Test d'intégration `test/parametres/DestinataireMessagesTests.java` : `lAdresseDestinataireModifieeEstRenvoyeeParParametresApi` (nouvelle adresse, puis `Optional.empty()` quand vide), `uneAdresseDestinataireInvalideEstRefusee` (422, champ `email_destinataire_messages`), `lAdresseDestinataireNApparaitJamaisDansLApiPublique` (ni valeur ni repère, pour les deux langues)
- [x] T047 [US3] Vérifier et, si besoin, corriger `ParametresService.lirePublics` et `ParametresApi.destinataireMessages()` (valeur normalisée en minuscules, vide → `Optional.empty()`) ; ajouter dans `test/ModulesTests.java` (ou un test dédié) la vérification que `messages` ne peut atteindre `parametres` que par `parametres.api`
- [x] T048 [US3] Dans l'écran des paramètres, libellé « Recevoir les messages du formulaire sur » avec une aide « Une copie de chaque message est envoyée à cette adresse ; les messages restent toujours consultables dans le backoffice » (clarification 1) ; test dans `parametres.spec.ts`

**Checkpoint**: US1 à US3 livrées ; il ne manque que le compteur et le journal.

---

## Phase 6: User Story 4 — Compteur « champs à compléter » (Priority: P2)

**Goal**: afficher « N champs à compléter » en en-tête de la page et exposer le compteur au tableau de bord.

**Independent Test**: vider un champ obligatoire, le compteur augmente de 1.

- [x] T049 [P] [US4] Test d'intégration `test/parametres/CompteurTests.java` : `leCompteurCompteLesChampsVidesEtLesReperes` (base vide = 15 ; saisir une valeur = 14 ; valeur `[À CONFIRMER]` comptée ; `tel_secondaire` et `youtube` jamais comptés ; tout rempli = 0), `GET /api/admin/parametres/resume` (200 admin, 401 sans session, 403 éditeur)
- [x] T050 [US4] Ajouter `GET /api/admin/parametres/resume` → `{ "champsACompleter": n }` dans `ParametresAdminController` (réservé `ADMIN`), alimenté par `ParametresService.champsACompleter()`
- [x] T051 [US4] Afficher le badge « N champs à compléter » (singulier à 1, absent à 0) en en-tête de `admin/pages/parametres/parametres.html` (`role="status"`, mis à jour après chaque enregistrement) et dans `admin/pages/accueil/accueil.ts` à côté du lien « Paramètres du site » (administrateur seulement ; le vrai tableau de bord arrive avec la SPEC 011) ; tests `parametres.spec.ts` et `accueil.spec.ts`

**Checkpoint**: US4 livrée.

---

## Phase 7: User Story 5 — Traçabilité (Priority: P3)

**Goal**: chaque champ modifié laisse une trace au journal ; les champs sensibles sans valeurs.

**Independent Test**: modifier `tel_secondaire` et lire la ligne de `journal`.

- [x] T052 [P] [US5] Test d'intégration `test/parametres/JournalParametresTests.java` : `chaqueChampModifieProduitUneEntreeDeJournal` (un `PUT` de 2 champs = 2 lignes `PARAMETRE_MODIFIE`, `type_contenu = parametre`, `contenu_id` = clé, libellé « Libellé : ancienne → nouvelle », « (vide) » pour une valeur absente, acteur et horodatage), `unChampSensibleNeConsignePasSesValeurs` (e-mail public, destinataire, logo : libellé « … modifié », aucune adresse dans `journal`), `aucunChangementAucuneEntree` (même valeur, ou même valeur après normalisation), `unLotInvalideNEcritRienAuJournal`
- [x] T053 [US5] Dans `ParametresService.enregistrer`, publier un `ActiviteEffectuee` (`site/commun/ActiviteEffectuee.java`) par clé dont la valeur normalisée change (R-07) : action `PARAMETRE_MODIFIE`, libellé construit avec `CleParametre.libelle()`, sans valeurs pour `sensible` ; pour le logo, publier aussi l'événement depuis la route de téléversement ; l'écouteur existant `JournalEcouteur` l'enregistre dans la même transaction
- [x] T054 [US5] Vérifier qu'aucun test de 001 (`JournalEcouteurTests`, etc.) ne dépend d'un journal vide après un enregistrement de paramètres ; corriger si besoin

**Checkpoint**: toutes les stories sont livrées.

---

## Phase 8: Polish et vérifications transverses

- [x] T055 [P] Mettre à jour `docs/reference/specification-technique-cjd.md` §7.1 (flèche `parametres --> medias`) et §8 (colonnes `type`, `sensible`, `repere`, `modifie_par`, `modifie_le` de `PARAMETRE`) pour refléter le plan ; l'ADR-0003 reste inchangé
- [x] T056 [P] Vérifier la règle « aucun CSS physique » et « aucun texte en dur » sur les fichiers ajoutés dans `site-web/` et `admin/` (`grep` des utilitaires interdits de `web/CLAUDE.md`) ; vérifier que `fr.json` et `ar.json` ont les mêmes clés
- [x] T057 [P] Vérifier la sobriété : réponse de `/api/public/parametres` < 2 Ko (plan, principe III) et poids de la page d'accueil du site inchangé ; aucune dépendance front ajoutée (`git diff web/package.json` vide)
- [x] T058 Exécuter `cd api && ./mvnw spotless:apply && ./mvnw verify` (dont `ModulesTests`, `MigrationV002Tests`, `AutorisationsTests`) et `cd web && npm run build && npm test` ; corriger jusqu'au vert
- [x] T059 Dérouler le parcours manuel de `quickstart.md` (étapes 1 à 11) sur la pile de développement et noter les écarts ; rejouer `npx playwright test parametres`
- [x] T060 Lancer les sous-agents `revue-spec`, `revue-securite` (téléversement du logo, URL, lecture publique, journal sans adresse) et `revue-a11y-rtl` sur le diff de la branche ; consigner leur bilan dans `specs/002-parametres-site/checklists/revues.md`

---

## Dépendances et ordre d'exécution

- **Setup (1)** → **Foundational (2)** → stories. La phase 2 bloque tout.
- **US1** (MVP) crée le service d'enregistrement, les contrôleurs, l'écran et le composant du site : **US2, US3, US4, US5 en dépendent** (elles étendent `ParametresService`, `ParametresAdminController` et l'écran).
- **US2**, **US3**, **US4** sont indépendantes entre elles après US1 ; **US5** étend `enregistrer` (T053 après T026 et T040).
- Dans une story : tests d'abord (échec attendu), puis normaliseurs/services, puis contrôleur, puis front.
- Phase 8 après toutes les stories ; T060 en dernier.

### Fichiers partagés (pas de [P] entre ces tâches)

- `ParametresService.java` : T015, T026, T040, T047, T053
- `ParametresAdminController.java` : T027, T042, T050
- `parametres.ts|html` et `parametres.spec.ts` : T029, T031, T043, T048, T051
- `web/e2e/parametres.spec.ts` : T034, T045
- `formats.ts` : T032, T044

## Exemples d'exécution en parallèle

```text
# Après la phase 2, pour US1 : tous les tests en même temps (fichiers distincts)
T018 NormaliseurTelephoneTests · T019 DonsTests · T020 EnregistrementLotTests · T021 AutorisationsParametresTests · T022 axe (site) · T023 numero-don.spec.ts

# Pour US2 : tests et normaliseurs indépendants
T035 · T036 · T037 · T038   puis   T039 (normaliseurs) en parallèle de T041 (traitement du logo)

# Front et API d'US1 en parallèle une fois T027 figé
T028–T031 (admin)   ‖   T032–T033 (site)
```

## Stratégie de livraison

1. **MVP** : Setup + Foundational + **US1** → les numéros de don sont saisissables et lisibles ; c'est le besoin immédiat du bureau (SC-001).
2. Ajouter **US2** (coordonnées, logo, réseaux), puis **US3** (destinataire), chacune testable seule.
3. **US4** (compteur) puis **US5** (journal) ; le journal peut être livré juste après US1 si le bureau l'exige plus tôt.
4. Phase 8 avant toute fusion.

## Reports vers d'autres specs (hors périmètre de ces tâches)

- Placer `numero-don`, le lien WhatsApp, les icônes de réseaux et le logo dans les pages du site : **SPEC 004 / 008**.
- Envoyer la copie des messages et les conserver en cas d'échec : **SPEC 009** (consomme `ParametresApi.destinataireMessages()`).
- Afficher le compteur sur le vrai tableau de bord : **SPEC 011** (consomme `ParametresApi.champsACompleter()`).
- Contrôle « aucun `[…]` » sur le HTML rendu du site : **SPEC 008**.
