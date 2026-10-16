---

description: "Tâches de la SPEC 001 — Authentification et gestion des utilisateurs"
---

# Tasks: Authentification et gestion des utilisateurs

**Input**: documents de `/specs/001-auth-utilisateurs/` — plan.md, spec.md, research.md (R-xx), data-model.md, contracts/auth-api.yaml, quickstart.md

**Prerequisites**: plan.md et spec.md (présents), constitution v1.0.0

**Tests**: INCLUS — la constitution (principe IX) exige qu'« un scénario d'acceptation devienne un test automatisé ». Écrire chaque test avant son implémentation et vérifier qu'il échoue.

**Organization**: tâches groupées par user story ; chaque story est livrable et testable seule.

## Format: `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, aucune dépendance en cours)
- **[Story]** : US1 à US4 (voir spec.md)
- Paquet Java racine : `api/src/main/java/mr/cjd/site/` (abrégé `site/`) ; tests : `api/src/test/java/mr/cjd/site/` (abrégé `test/`)
- Front : `web/projects/admin/src/app/` (abrégé `admin/`)
- Noms métier en français, mots-clés techniques en anglais ; commentaires et messages en français

## Phase 1: Setup

**Purpose**: dépendances et configuration de base

- [x] T001 Ajouter à `api/pom.xml` les dépendances `spring-boot-starter-session-jdbc`, `spring-boot-starter-mail`, Bucket4j (core) et `org.bouncycastle:bcprov-jdk18on` (acceptée dans plan.md « Dépendances à valider ») ; supprimer le commentaire « Ajoutées par les specs suivantes » pour ces quatre ; figer les versions non gérées par le BOM — **Réalisé** : Bucket4j `bucket4j_jdk17-core` 8.21.0 et BouncyCastle `bcprov-jdk18on` 1.86 (versions lues dans Maven Central le 2026-10-08).
- [x] T002 [P] Compléter `api/src/main/resources/application.yml` : `spring.session.store-type=jdbc` avec expiration 30 jours (`server.servlet.session.timeout: 30d`), `spring.mail.host/port` (défaut `localhost:1025`, variables d'environnement), propriété `cjd.admin-url` (URL de base du backoffice utilisée dans les liens des e-mails ; défaut `http://localhost:4300/admin`, variable d'environnement `CJD_ADMIN_URL`), propriétés `cjd.auth.*` (durée lien connexion 15 min, invitation 7 jours, seuils 5 échecs / 15 min et 3 liens / 15 min, délai de mise à jour de la dernière activité 5 min), cookie `Secure` désactivable pour le profil `dev`
- [x] T003 [P] Créer l'arborescence front vide `admin/auth/`, `admin/pages/connexion/`, `admin/pages/lien/`, `admin/pages/parametres/utilisateurs/`, `admin/pages/mot-de-passe/` (fichiers `.gitkeep` à retirer dès qu'un fichier y arrive)

---

## Phase 2: Foundational (bloque toutes les stories)

**Purpose**: schéma, sécurité, journal, e-mail, limiteur — tout ce que les 4 stories partagent

**⚠️ CRITICAL**: aucune story ne démarre avant la fin de cette phase

### Base de données

- [x] T004 Créer `api/src/main/resources/db/migration/V001__auth.sql` (une seule migration, jamais modifiée une fois commitée) avec : table `utilisateur` (`id uuid PK`, `email text NOT NULL UNIQUE` + `CHECK (email = lower(btrim(email)))`, `nom text NOT NULL` 1 à 100 caractères, `role text NOT NULL CHECK IN ('ADMIN','EDITEUR')`, `statut text NOT NULL CHECK IN ('INVITE','ACTIF','DESACTIVE')`, `mot_de_passe_hash text NULL`, `derniere_activite timestamptz NULL`, `created_at`/`updated_at timestamptz NOT NULL`, `updated_by uuid NULL FK utilisateur`) ; table `jeton_connexion` (`id uuid PK`, `utilisateur_id uuid NOT NULL FK utilisateur ON DELETE CASCADE`, `jeton_hash bytea NOT NULL UNIQUE`, `type text NOT NULL CHECK IN ('CONNEXION','INVITATION','REINITIALISATION')`, `expire_le timestamptz NOT NULL`, `utilise_le timestamptz NULL`, `created_at timestamptz NOT NULL`, index `(utilisateur_id, type)`) ; table `journal` (`id bigint identity PK`, `utilisateur_id uuid NULL FK utilisateur`, `action text NOT NULL`, `type_contenu text NOT NULL`, `contenu_id text NULL`, `libelle text NULL`, `cree_le timestamptz NOT NULL`, index `(cree_le DESC)`) ; tables Spring Session JDBC (schéma officiel PostgreSQL)
- [x] T005 [P] Test `test/MigrationV001Tests.java` : la migration s'applique sur base vide (Testcontainers `postgres:18`), les `CHECK` rejettent un e-mail non normalisé, un rôle ou un statut inconnu

### Domaine et journal

- [x] T006 [P] Créer les types du domaine dans `site/auth/domaine/` : `Role` (`ADMIN`, `EDITEUR`), `StatutUtilisateur` (`INVITE`, `ACTIF`, `DESACTIVE`), `TypeJeton` (`CONNEXION`, `INVITATION`, `REINITIALISATION`), `MethodeConnexion` (`LIEN`, `MOT_DE_PASSE`)
- [x] T007 Créer l'entité `Utilisateur` dans `site/auth/domaine/Utilisateur.java` (champs et contraintes de data-model.md, e-mail normalisé trim + minuscules à la construction, `initiales()` calculées, `methodeConnexion()` déduite de `mot_de_passe_hash`) avec les méthodes métier `activer()`, `desactiver()`, `reactiver()`, `changerRole(Role)` ; transitions de statut selon data-model.md
- [x] T008 [P] Créer l'entité `JetonConnexion` dans `site/auth/domaine/JetonConnexion.java` (`jeton_hash` SHA-256 de 32 octets, `type`, `expire_le`, `utilise_le`) avec `estValide(Instant)`
- [x] T009 [P] Créer les repositories dans `site/auth/infra/` : `UtilisateurRepository` (recherche par e-mail normalisé, administrateurs actifs `FOR UPDATE`) et `JetonConnexionRepository` (invalidation des jetons non utilisés d'un utilisateur et d'un type, consommation conditionnelle `WHERE utilise_le IS NULL AND expire_le > :maintenant`)
- [x] T010 [P] Créer le record `ActiviteEffectuee` dans `site/auth/api/ActiviteEffectuee.java` (champs de data-model.md) et l'écouteur transactionnel `site/commun/JournalEcouteur.java` qui l'enregistre dans `journal` (R-07) ; jamais d'e-mail, de jeton ni de mot de passe dans `libelle` — **Réalisé** : l'événement `ActiviteEffectuee` est dans `site/commun/` et non `site/auth/api/` : `commun` (module ouvert) l'écoute et `auth` le publie ; le placer dans `auth` créerait un cycle `commun` ↔ `auth` refusé par Modulith.
- [x] T011 [P] Test `test/commun/JournalEcouteurTests.java` : un `ActiviteEffectuee` publié dans une transaction validée crée une ligne `journal`, et aucune ligne si la transaction est annulée
- [x] T012 [P] Créer `site/auth/api/UtilisateurActuel.java` (id, rôle) — seule classe de `auth` utilisable par les autres modules (ADR-0001)

### Services transverses

- [x] T013 [P] Créer `site/auth/infra/GenerateurJeton.java` : 32 octets `SecureRandom`, encodage base64url sans remplissage (43 caractères) pour le lien, hash SHA-256 pour le stockage (R-02) ; test `test/auth/GenerateurJetonTests.java`
- [x] T014 Créer `site/auth/infra/LimiteurTentatives.java` (Bucket4j en mémoire, `Clock` injectée — à faire après T016) : clés `echec:email`, `echec:ip` (5 / 15 min), `lien:email` (3 / 15 min) ; refus 15 minutes avec `Retry-After` (R-05) ; test `test/auth/LimiteurTentativesTests.java` avec une horloge de test
- [x] T015 [P] Créer `site/auth/infra/EnvoiEmailAuth.java` (SMTP via `spring.mail.*`, gabarits texte + HTML en français pour connexion, réinitialisation et invitation, lien `${cjd.admin-url}/connexion/lien/{jeton}` (jamais `cjd.site-url`, qui désigne le site public), envoi après la réponse HTTP — R-06, R-13) ; test d'intégration avec Mailpit (conteneur `axllent/mailpit`) dans `test/auth/EnvoiEmailAuthTests.java`
- [x] T016 [P] Définir le bean `Clock` (fuseau `Africa/Nouakchott`) dans `site/commun/HorlogeConfig.java` s'il n'existe pas encore
- [x] T017 [P] Créer `site/commun/ErreursHandler.java` (`@RestControllerAdvice` → `ProblemDetail` RFC 9457, libellés français, `erreurs[]` par champ, 429 avec `Retry-After`, 409) ; test `test/commun/ErreursHandlerTests.java`
- [x] T018 Étendre `site/commun/SecuriteConfig.java` : sessions JDBC avec rotation de l'identifiant à la connexion, `HttpStatusEntryPoint(401)` sans session et `AccessDeniedHandler` → 403 `ProblemDetail` (R-08), `/api/auth/**` ouvert sauf `moi`, `moi/mot-de-passe` et `deconnexion` qui exigent une session, `@EnableMethodSecurity` ; test `test/commun/SecuriteConfigTests.java` (401 sans session sur une route `/api/admin/**` factice, 403 avec un rôle insuffisant) — **Réalisé** : la chaîne de sécurité expose un point d'extension `PersonnalisationSecurite` (dans `commun`) que `auth` implémente (`ActiviteSecurite`), pour la même raison de cycle ; le filtre CSRF force l'écriture du cookie `XSRF-TOKEN`.
- [x] T019 [P] Créer `site/auth/infra/MotDePasseConfig.java` : bean `PasswordEncoder` = `DelegatingPasswordEncoder` avec Argon2id par défaut (R-04, dépend de T001) ; test `test/auth/MotDePasseConfigTests.java` (hash préfixé `{argon2}`, vérification réussie / échouée)
- [x] T020 [P] Créer `site/auth/infra/FiltreDerniereActivite.java` : met à jour `utilisateur.derniere_activite` au plus une fois toutes les 5 minutes par utilisateur (R-10, `Clock` injectée, dépend de T016) et l'enregistrer dans la chaîne de filtres de T018 ; test `test/auth/FiltreDerniereActiviteTests.java`
- [x] T021 [P] Créer `site/auth/infra/RevocationSessions.java` : suppression de toutes les sessions d'un utilisateur (index nom du principal, `FindByIndexNameSessionRepository`) avec option « sauf la session courante » (R-01) ; test `test/auth/RevocationSessionsTests.java`
- [x] T022 Créer la base de tests `test/auth/AuthIntegrationTest.java` : Testcontainers `postgres:18` + `axllent/mailpit`, client HTTP avec gestion du cookie `SESSION` et du jeton CSRF, outils pour créer un utilisateur (ADMIN/EDITEUR, ACTIF/INVITE/DESACTIVE) et lire le dernier e-mail de Mailpit — **Réalisé** : avec deux utilitaires de test, `ClientHttp` (cookies + CSRF) et `Mailpit` (lecture des e-mails).

### Front — socle

- [x] T023 [P] Créer `admin/auth/session.service.ts` (signals : utilisateur courant, rôle ; appel à `GET /api/auth/moi` au démarrage pour poser le cookie `XSRF-TOKEN` ; un 401 sur cet appel signifie « non connecté » et n'est pas une erreur (R-09)) et `admin/auth/auth.models.ts` (types alignés sur `contracts/auth-api.yaml`) ; test Vitest `admin/auth/session.service.spec.ts`
- [x] T024 [P] Créer `admin/auth/auth.interceptor.ts` (401 → redirection `/admin/connexion`, sauf pour l'appel initial `GET /api/auth/moi` et lorsque l'on est déjà sur `/admin/connexion**` (évite une boucle de redirection), 403 → message « Accès réservé aux administrateurs », cookie/en-tête CSRF) et `admin/auth/role.guard.ts` (ergonomie seulement : l'API reste l'autorité, R-15) ; tests Vitest
- [x] T025 Brancher le tout dans `admin/app.config.ts` (`provideHttpClient(withInterceptors(...))`, `withXsrfConfiguration`) et déclarer les routes `connexion`, `connexion/lien/:jeton`, `mot-de-passe`, `parametres` dans `admin/app.routes.ts` — **Réalisé** : seules les routes `''`, `connexion` et `connexion/lien/:jeton` sont déclarées ; `mot-de-passe` et `parametres` arrivent avec US2 et US3.

**Checkpoint**: schéma appliqué, sécurité 401/403 en place, journal et e-mail opérationnels — les stories peuvent démarrer.

---

## Phase 3: User Story 1 - Se connecter par lien magique (P1) 🎯 MVP

**Goal**: un membre actif reçoit un lien, l'ouvre et arrive sur le tableau de bord.

**Independent Test**: avec un compte `ACTIF` créé en base, demander un lien, l'ouvrir, arriver sur le tableau de bord (quickstart, parcours 1 et 2).

### Tests (écrire d'abord, vérifier qu'ils échouent)

- [x] T026 [P] [US1] Test d'intégration `test/auth/LienMagiqueTests.java` — `unCompteActifRecoitUnLienDeConnexion()` (US1.1), `uneAdresseInconnueRecoitLaMemeReponseSansEmail()` (US1.2, FR-003 : même corps et même statut 202, aucun e-mail), `unLienValideOuvreLaSession()` (US1.3), `unLienUtiliseOuExpireEstRefuse()` (US1.4, 410)
- [x] T027 [P] [US1] Tests des cas limites dans `test/auth/LienMagiqueCasLimitesTests.java` — `seulLeDernierLienDemandeEstValable()`, `unLienEstAccepteSurUnAutreAppareil()` (clarification 1), `lEmailEstNormalise()` (majuscules et espaces), `troisDemandesParQuinzeMinutesMaximum()` (FR-004, 429), `unCompteInviteOuDesactiveRecoitLaReponseNeutreSansEmail()` (R-06)
- [x] T028 [P] [US1] Test Vitest `admin/pages/connexion/connexion.spec.ts` : états « saisie », « Vérifiez votre boîte e-mail », lien expiré ; test axe (libellés, focus) — **Réalisé** : contrôles d'accessibilité écrits à la main (libellé lié au champ, type et autocomplétion, zones ≥ 44 px, `role=alert`, `aria-invalid`) ; `axe-core` n'est pas installé, son ajout est reporté à la phase 7 (T060 et suivantes) avec justification dans `plan.md`.
- [x] T029 [P] [US1] Test E2E Playwright `web/e2e/lien-magique.spec.ts` : viewport 390 px, demande → lecture dans Mailpit → ouverture → tableau de bord, durée < 1 minute (SC-001) — **Réalisé** : `web/e2e/lien-magique.spec.ts` (2 parcours : connexion complète < 1 minute avec contrôle axe à chaque écran, et adresse inconnue sans e-mail), sur Chromium mobile 390 px et bureau.

### Implementation

- [x] T030 [US1] Créer `site/auth/domaine/DemandeLienService.java` : normalise l'e-mail, applique `LimiteurTentatives`, invalide les jetons précédents du même type, crée le jeton `CONNEXION` (15 min), publie l'envoi — pour tout compte non `ACTIF` ou inconnu, ne fait rien mais renvoie le même résultat
- [x] T031 [US1] Créer `site/auth/domaine/ConsommationLienService.java` : consomme le jeton par mise à jour conditionnelle (usage unique), passe `INVITE` → `ACTIF` pour une invitation, ouvre la session, publie `ActiviteEffectuee(action=CONNEXION)`, renvoie la destination (`TABLEAU_DE_BORD`)
- [x] T032 [US1] Créer les DTO `record` dans `site/auth/web/dto/` (`DemandeLien`, `ReponseNeutre`, `ConnexionReussie`, `Moi`) conformes à `contracts/auth-api.yaml`
- [x] T033 [US1] Créer `site/auth/web/AuthController.java` : `POST /api/auth/lien` (202 neutre), `POST /api/auth/lien/{jeton}` (200 ou 410), `GET /api/auth/moi` (200 ou 401) ; mémoriser l'appareil (user-agent abrégé) en attribut de session (R-10)
- [x] T034 [US1] Relire les maquettes de `docs/design/` (principe X) pour **tous** les écrans de cette spec — « BO mobile · Connexion », état « Vérifiez votre boîte e-mail », lien expiré, liste des utilisateurs et invitation, changement de mot de passe — et noter dans `specs/001-auth-utilisateurs/research.md` (section R-15) les écarts éventuels ; si une maquette manque, le consigner en `[À CONFIRMER]` au lieu de l'inventer. À faire avant T035, T044 et T052
- [x] T035 [P] [US1] Créer l'écran `admin/pages/connexion/connexion.ts` (+ `.html`, `.css` en propriétés logiques, zones tactiles ≥ 44 × 44 px) : champ e-mail, bouton « Recevoir un lien », état « Vérifiez votre boîte e-mail », message d'erreur 429 — **Réalisé** : le bouton porte le libellé de la maquette « Recevoir un lien de connexion » ; le logo est omis (`[À CONFIRMER]`, voir research R-15).
- [x] T036 [P] [US1] Créer la page `admin/pages/lien/lien.ts` : lit `:jeton`, appelle `POST /api/auth/lien/{jeton}`, redirige vers le tableau de bord ou affiche « Lien expiré ou déjà utilisé » avec bouton « Demander un nouveau lien »

**Checkpoint**: US1 complète et testable seule (MVP).

---

## Phase 4: User Story 2 - Se connecter par e-mail et mot de passe (P1)

**Goal**: un membre ayant un mot de passe l'utilise ; il peut le réinitialiser par lien.

**Independent Test**: basculer sur « Utiliser un mot de passe », se connecter ; « Mot de passe oublié ? » mène au formulaire (quickstart, parcours 3).

### Tests

- [x] T037 [P] [US2] Test `test/auth/ConnexionMotDePasseTests.java` — `lesBonsIdentifiantsOuvrentLaSession()` (US2.1), `desIdentifiantsIncorrectsDonnentUnMessageUnique()` (US2.2 : « E-mail ou mot de passe incorrect », identique pour adresse inconnue et mot de passe faux), `cinqEchecsBloquentLaConnexionQuinzeMinutes()` (US2.3, par adresse et par IP, 429 + `Retry-After`)
- [x] T038 [P] [US2] Test `test/auth/ReinitialisationTests.java` — `leLienDeReinitialisationAmeneAuChangementDeMotDePasse()` (US2.4 : destination `MOT_DE_PASSE`), `unMotDePasseDeMoinsDeDixCaracteresEstRefuse()` (« au moins 10 caractères »)
- [x] T039 [P] [US2] Test Vitest `admin/pages/mot-de-passe/mot-de-passe.spec.ts` et bascule dans `connexion.spec.ts` (lien ↔ mot de passe)

### Implementation

- [x] T040 [US2] Créer `site/auth/domaine/ConnexionService.java` : vérifie l'encodeur, applique `LimiteurTentatives` (échecs par adresse et par IP), message d'erreur unique, publie `ActiviteEffectuee(CONNEXION)`
- [x] T041 [US2] Étendre `DemandeLienService` (T030) pour le motif `REINITIALISATION` (jeton 15 min) et `ConsommationLienService` (T031) pour renvoyer `MOT_DE_PASSE` dans ce cas — **Réalisé** : le motif est un enum `MotifLien` (`CONNEXION` par défaut, `REINITIALISATION`) ; chaque type de jeton est invalidé séparément (demander une réinitialisation n'annule pas un lien de connexion déjà envoyé).
- [x] T042 [US2] Ajouter à `AuthController` (T033) : `POST /api/auth/connexion` (200/401/429) et `PUT /api/auth/moi/mot-de-passe` (204 ; minimum 10 caractères, stockage Argon2id, journal `CHANGEMENT_MOT_DE_PASSE`) ; DTO `Identifiants`, `NouveauMotDePasse` — **Réalisé** : `NouveauMotDePasse` ajoute un plafond de 128 caractères (garde technique contre un corps géant envoyé au hachage) en plus du minimum de 10 ; les corps illisibles (ex. motif inconnu) donnent un 400 RFC 9457. La fermeture des autres sessions au changement de mot de passe reste dans US4 (T055).
- [x] T043 [P] [US2] Étendre `admin/pages/connexion/connexion.ts` : bascule « Utiliser un mot de passe » ↔ « Recevoir un lien », lien « Mot de passe oublié ? »
- [x] T044 [P] [US2] Créer `admin/pages/mot-de-passe/mot-de-passe.ts` : formulaire de définition ou changement, validation 10 caractères, retour au tableau de bord — **Réalisé** : pas de maquette dédiée : texte et mise en page `[À CONFIRMER]`, bâtis sur les jetons de la maquette de connexion ; le lien « Plus tard » renvoie à l'accueil.

**Checkpoint**: US1 + US2 fonctionnent indépendamment.

---

## Phase 5: User Story 3 - Inviter et gérer les membres (P1, administrateur)

**Goal**: l'administrateur invite, change le rôle, désactive, réactive, renvoie une invitation.

**Independent Test**: inviter un Éditeur, il se connecte, ne voit pas « Paramètres » (quickstart, parcours 4 à 6).

### Tests

- [x] T045 [P] [US3] Test `test/auth/InvitationTests.java` — `lAdministrateurInviteUnMembreAvecUnLienDeSeptJours()` (US3.1), `uneAdresseDejaUtiliseeDonne409()`, `uneInvitationRenvoyeeAnnuleLAncienne()` (clarification 4), `renvoyerSurUnCompteNonInviteDonne409()`
- [x] T046 [P] [US3] Test `test/auth/AutorisationsTests.java` — `unEditeurNePeutPasAccederAuxRoutesReservees()` (US3.2 : 403 sur liste, invitation, modification), `toutesLesRoutesAdminRefusentUneRequeteSansSession()` (SC-002 : énumère toutes les routes `/api/admin/**` enregistrées et attend 401), `unEditeurNAtteintAucuneFonctionReserveeALAdministrateur()` (SC-003)
- [x] T047 [P] [US3] Test `test/auth/GestionComptesTests.java` — `desactiverUnCompteFermeSesSessions()` (US3.3, session d'un éditeur connecté invalidée immédiatement), `onNePeutPasDesactiverLeDernierAdministrateur()` et `onNePeutPasRetrograderLeDernierAdministrateur()` (US3.4, 409), `deuxDesactivationsSimultaneesLaissentUnAdministrateur()` (R-12), `reactiverUnCompte()`, `reactiverUnCompteJamaisConnecteLeRemetAInvite()` (hypothèse de data-model.md), `chaqueActionSensibleEstJournalisee()` (FR-010 : invitation, renvoi, changement de rôle, désactivation, réactivation)
- [x] T048 [P] [US3] Test Vitest `admin/pages/parametres/utilisateurs/utilisateurs.spec.ts` : liste avec nom, e-mail, rôle, méthode de connexion, dernière activité (FR-008) ; test axe — **Réalisé** : contrôles d'accessibilité écrits à la main (libellés liés, lignes de 64 px, `aria-expanded`, `role=alertdialog`) ; axe-core toujours reporté à la phase 7.
- [x] T049 [P] [US3] Test E2E Playwright `web/e2e/invitation.spec.ts` : invitation d'un Éditeur, connexion par l'invitation, absence de l'entrée « Paramètres », accès direct refusé avec « Accès réservé aux administrateurs » — **Réalisé** : `web/e2e/invitation.spec.ts` : invitation (focus, erreurs de champ), connexion de l'invité, absence de « Paramètres », accès direct refusé, API en 403, désactivation avec confirmation et session fermée immédiatement ; axe sur 4 états ; mobile et bureau.

### Implementation

- [x] T050 [US3] Créer `site/auth/domaine/GestionUtilisateursService.java` : `inviter`, `renvoyerInvitation`, `modifier` (rôle, statut), invariant « au moins un administrateur actif » avec verrou sur les administrateurs actifs (R-12), appel à `RevocationSessions` (T021) à la désactivation, publication de `ActiviteEffectuee` pour chaque action, `@Transactional` par cas d'usage — **Réalisé** : un changement de rôle ferme aussi les sessions du compte (le rôle est copié dans la session à la connexion, sinon un administrateur rétrogradé garderait ses droits jusqu'à l'expiration) ; la liste est triée administrateurs d'abord, puis par nom.
- [x] T051 [US3] Créer `site/auth/web/UtilisateursAdminController.java` : `GET|POST /api/admin/utilisateurs`, `PATCH /api/admin/utilisateurs/{id}`, `POST /api/admin/utilisateurs/{id}/invitation`, `@PreAuthorize("hasRole('ADMIN')")` ; DTO `Utilisateur`, `Invitation`, `ModificationUtilisateur` (entités jamais exposées) — **Réalisé** : l'accès réservé aux administrateurs est aussi appliqué **au niveau de l'URL** (`AutorisationsAdminSecurite`, règle placée avant les règles générales) : sans cela, un éditeur qui envoyait un corps invalide recevait 400 au lieu de 403, la validation passant avant `@PreAuthorize`. `@PreAuthorize` est conservé en défense en profondeur. Découvert par le test SC-003.
- [x] T052 [P] [US3] Créer `admin/pages/parametres/utilisateurs/utilisateurs.ts` : liste (FR-008), formulaire d'invitation (nom, e-mail, rôle), changement de rôle, désactivation/réactivation avec boîte de confirmation, bouton « Renvoyer l'invitation », message d'erreur « dernier administrateur » — **Réalisé** : route `parametres/utilisateurs` (et non `#utilisateurs`, voir analyse T1) ; maquette : avatar à initiales, nom, méta « Lien par e-mail · il y a 2 h », pastille de rôle, bouton « + Inviter un membre » ; la désactivation passe par une confirmation en ligne (pas de `<dialog>`, non pris en charge par jsdom).
- [x] T053 [US3] Brancher `role.guard.ts` (T024) sur la route `parametres` et masquer l'entrée « Paramètres » pour un Éditeur dans `admin/app.ts` — **Réalisé** : il n'y a pas encore de menu dans `app.ts` : l'entrée « Paramètres · Utilisateurs » est portée par la page d'accueil (`accueil.ts`) et masquée pour un éditeur ; l'accès direct par l'URL renvoie à l'accueil avec « Accès réservé aux administrateurs ».

**Checkpoint**: gestion complète des comptes, SC-002 et SC-003 verts.

---

## Phase 6: User Story 4 - Se déconnecter et gérer son compte (P2)

**Goal**: déconnexion propre et sessions fermées au changement de mot de passe.

**Independent Test**: se déconnecter puis constater que le tableau de bord n'est plus accessible ; changer son mot de passe depuis un 2ᵉ appareil (quickstart, parcours 3).

### Tests

- [x] T054 [P] [US4] Test `test/auth/CompteTests.java` — `laDeconnexionDetruitLaSession()` (US4.1), `changerLeMotDePasseFermeLesAutresSessions()` (US4.2 : la session courante reste ouverte), `uneSessionInactiveTrenteJoursExpire()` (FR-009 : l'expiration est calculée par Spring Session JDBC à partir de `last_access_time` en base, pas par le `Clock` injecté ; le test recule `last_access_time` de 30 jours puis déclenche le nettoyage des sessions expirées et vérifie le 401) — **Réalisé** : 8 tests ; l'expiration est vérifiée en reculant `last_access_time` et `expiry_time` en base de 30 jours (401 puis `cleanUpExpiredSessions()` supprime la ligne) et le maximum d'inactivité est contrôlé à 2 592 000 s ; 29 jours restent valides.
- [x] T055 [P] [US4] Test Vitest `admin/auth/session.service.spec.ts` (déconnexion → état vidé, redirection) — **Réalisé** : le service injecte le `Router` et revient à `/connexion` même si l'API répond 401 (session déjà fermée).

### Implementation

- [x] T056 [US4] Ajouter `POST /api/auth/deconnexion` (204) à `AuthController` et la destruction de la session — **Réalisé** : `SecurityContextLogoutHandler` (session détruite côté serveur) et `CookieClearingLogoutHandler("SESSION")`.
- [x] T057 [US4] Étendre `PUT /api/auth/moi/mot-de-passe` (T042) pour appeler `RevocationSessions` « sauf la session courante » (T021) — **Réalisé** : le service reçoit l'identifiant de la session courante (`requete.getSession().getId()`) ; les sessions des autres comptes ne sont pas touchées.
- [x] T058 [P] [US4] Ajouter le bouton « Se déconnecter » et l'accès « Mon mot de passe » dans `admin/app.ts` (zones tactiles ≥ 44 px) — **Réalisé** : la barre du compte est dans la coque `app.ts` : initiales (avec `aria-label` du nom), « Mon mot de passe », « Se déconnecter » ; masquée sur l'écran de connexion.

**Checkpoint**: les 4 stories sont indépendamment fonctionnelles.

---

## Phase 7: Polish & transversal

- [x] T059 [P] Vérifier `ModulesTests` (aucune importation de l'intérieur de `auth` par un autre module ; seuls `auth/api` est exposé) et corriger les `package-info.java` si besoin — **Réalisé** : aucun import de l'intérieur d'`auth` depuis un autre module ; `auth/api` est déclaré interface nommée Modulith (`@NamedInterface("api")`) ; `ModulesTests` vert.
- [x] T060 [P] Test axe-core + contrôle manuel de contraste sur les écrans connexion, lien, mot de passe, utilisateurs ; vérifier l'absence de propriétés CSS physiques (`left`, `right`, `margin-left`…) dans `web/projects/admin` et `web/projects/ui` — **Réalisé** : **CSS physique** : aucune dans `admin` ni `ui`. **Contrastes** calculés depuis les jetons : tout le texte ≥ 4,5:1 (min. 5,2:1) et les bordures de champ ≥ 3:1 ; **un défaut trouvé** : l'anneau de focus doré faisait 1,64:1 sur le sable et 1,84:1 sur le blanc (< 3:1, WCAG 1.4.11) → remplacé dans `ui/src/styles/tokens.css` par un trait bleu nuit avec liseré blanc (≈ 12:1 sur sable, visible aussi sur fond sombre). **axe-core** (dev, justifié dans `plan.md`) : 10 contrôles sur connexion (4 états), lien, mot de passe, utilisateurs (liste, ligne ouverte, confirmation, formulaire), accueil et barre du compte, 0 violation ; un test de sabotage a confirmé que l'outil détecte bien un champ sans libellé. `color-contrast` reste désactivé dans axe (jsdom ne calcule pas les styles) : c'est le calcul ci-dessus qui le remplace.
- [x] T061 [P] Documenter la procédure d'amorçage du premier administrateur (requête SQL type avec adresse fictive) dans `infra/README.md` ou `docs/exploitation.md`, sans aucune adresse réelle (clarification 3) — **Réalisé** : `docs/exploitation.md` : procédure en 4 étapes avec requête `INSERT` (adresse fictive, `uuidv7()` vérifié sur PostgreSQL 18.6), tableau de dépannage et table des variables.
- [x] T062 [P] Mettre à jour `api/README.md` et `web/README.md` (variables `cjd.auth.*`, SMTP, cookie `Secure` en dev) — **Réalisé** : `api/README.md` (cookie `Secure`, Mailpit, variables) et `web/README.md` (routes, session, proxy).
- [x] T063 [P] Ajouter `CJD_ADMIN_URL` au service `api` de `infra/compose.yml` (dérivé de `DOMAINE` : aucune variable nouvelle dans `infra/.env.example`) — ne pas lire ni écrire `infra/.env` — **Réalisé** : `CJD_ADMIN_URL: https://${DOMAINE}/admin` est **dérivé de `DOMAINE`** : pas de nouvelle variable à mettre dans `.env`, donc `.env.example` est inchangé. Ajout de `CJD_SMTP_AUTH`/`CJD_SMTP_STARTTLS` (SMTP authentifié sur le port 587, ADR-0004) et `CJD_EXPEDITEUR`. **Non testé** contre un vrai Stalwart (aucun serveur disponible ici).
- [x] T064 Lancer `cd api && ./mvnw spotless:apply && ./mvnw verify` et `cd web && npm run build && npm test` ; corriger jusqu'au vert — **Réalisé** : `spotless:apply` ne fonctionnait pas sous JDK 25 : `palantirJavaFormat` passé à 2.102.0 (version lue dans Maven Central) ; 33 fichiers de cette spec reformatés, les 46 fichiers d'origine étaient déjà conformes. API 91 tests, front 72 tests, `spotless:check` vert.
- [x] T065 Dérouler `quickstart.md` à la main (parcours 1 à 6) avec Mailpit — **Réalisé** : les six parcours ont été déroulés dans Chrome avec Mailpit : (1) lien magique ; (2) adresse inconnue, aucun e-mail (0 message) ; (3) mot de passe, réinitialisation, 5 échecs puis 429 `Retry-After: 900` ; (4) invitation d'un éditeur, sans entrée « Paramètres », accès direct refusé ; (5) désactivation avec confirmation, dernier administrateur refusé ; (6) invitation renvoyée : les deux anciens liens donnent 410, le plus récent ouvre la session. Focus, titres de page et `aria-*` contrôlés dans le navigateur.
- [x] T066 Lancer les sous-agents `revue-spec`, `revue-securite` et `revue-a11y-rtl` sur le diff de la branche et corriger les points bloquants — **Réalisé** : `revue-spec` (0 bloquant), `revue-securite` (2 « bloquants » dont 1 inexact, 5 importants), `revue-a11y-rtl` (0 bloquant, 6 importants). Détail et décisions dans `research.md` (« Revues de fin de spec »). **Corrigés** : limiteur borné sans remise à zéro globale, limites par IP, tentatives réservées avant le hachage et plafond de hachages simultanés, révocation des sessions à l'ouverture d'un lien de réinitialisation, jetons supprimés à la désactivation, message CSRF distinct, journal d'erreur d'e-mail, longueurs maximales, test d'expiration de l'invitation, contrat OpenAPI complété ; accessibilité : gestion du focus (confirmation, formulaire, état envoyé), erreurs rattachées aux champs, régions d'annonce persistantes, titres de page, `replaceUrl` et `no-referrer` pour le jeton. **Non corrigé volontairement** (changent la spec) : ancien mot de passe exigé au changement, durée de vie absolue des sessions, blocage ciblé d'un compte. **Rejeté** : B1 (l'IP derrière le proxy était déjà lue correctement, prouvé par test ; durcissement `native` appliqué quand même).

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → Phases 3 à 6 → Phase 7.** La phase 2 bloque tout.
- **US1** est le MVP et ne dépend que de la phase 2.
- **US2** réutilise `AuthController`, `DemandeLienService` et `ConsommationLienService` de US1 : la faire après US1 (mêmes fichiers).
- **US3** est indépendante de US1/US2 côté API (comptes créés en base pour les tests) ; son écran réutilise le socle front de la phase 2. La connexion réelle d'un invité passe par US1 (T031).
- **US4** dépend de `PUT /moi/mot-de-passe` (T042, US2) et de `RevocationSessions` (T021).
- Au sein d'une story : tests → entités/services → contrôleur → écrans.

### Parallel opportunities

- Phase 1 : T002 et T003 en parallèle de T001.
- Phase 2 : après T004, T005–T006, T008–T013, T015–T017, T019, T021 et T023–T024 sont parallélisables (fichiers distincts) ; T014 attend T016 (`Clock`), T020 attend T016 et T018, T019 attend T001 ; T007, T018, T022, T025 suivent leurs dépendances.
- Phase 3 : T026–T029 (tests) en parallèle ; T035 et T036 (écrans) en parallèle après T033.
- Phases 5 et 6 : tests [P] en parallèle ; US3 et US4 peuvent être menées par deux personnes une fois US1 + US2 terminées.

### Parallel Example: User Story 1

```text
Tests en parallèle : T026, T027, T028, T029
Écrans en parallèle : T035 (connexion), T036 (lien)
```

## Implementation Strategy

1. **MVP = Phase 1 + 2 + US1** : valider seul (quickstart parcours 1–2), puis démonstration au bureau.
2. Ajouter US2, puis US3 (permet d'inviter d'autres membres), puis US4.
3. Phase 7 avant ouverture de la pull request ; message de commit : `feat(001): …`.
4. Chaque tâche cochée est suivie d'un commit si elle est autonome (Conventional Commits en français).

## Notes

- Le premier administrateur est inséré à la main (R-14) : aucune migration ne contient d'adresse réelle.
- Les points « à confirmer » du plan sont couverts par T027 (comptes non `ACTIF` sans lien) et T047 (réactivation d'un `INVITE`) ; ajuster les tests si le bureau tranche autrement.

## Notes d'implémentation (MVP : T001 à T036)

- **API** : `./mvnw verify` → 60 tests, 0 échec (dont `ModulesTests`) après les revues (107 tests). **Front** : `ng test admin` → 83 tests, 0 échec.
- **Vérification manuelle dans Chrome (2026-10-08)** : accueil protégé → redirection vers `/admin/connexion` ; adresse saisie avec majuscules et espaces ; écran « Vérifiez votre boîte e-mail » ; e-mail reçu dans Mailpit (adresse normalisée, lien `…/admin/connexion/lien/<jeton>`) ; ouverture du lien → `/admin/` ; `GET /api/auth/moi` → 200 ; rejeu du lien → 410. Styles calculés conformes aux jetons de la maquette (en-tête `nuit`, fond `sable`, champs 48 px, rayon 12 px).
- **Formatage** : `spotless:apply` plantait sous JDK 25 ; réparé en phase 7 (T064, `palantirJavaFormat` 2.102.0).
- **Reste à faire** : rien dans cette spec (66 tâches sur 66). Hors périmètre : brancher les E2E dans la CI (`web/README.md`).
- **US2 vérifiée dans Chrome (2026-10-08)** : bascule « Utiliser un mot de passe » ↔ « Recevoir un lien par e-mail » ; « Mot de passe oublié ? » → e-mail « Réinitialisation de votre mot de passe C.J.D. » → lien → `/admin/mot-de-passe` (« au moins 10 caractères » refusé côté client) → mot de passe enregistré → `/admin/` ; mauvais mot de passe et adresse inconnue → même 401 « E-mail ou mot de passe incorrect » ; bonne connexion avec adresse en majuscules/espaces → 200 ; hash stocké `{argon2}$argon2id…` ; journal : `CONNEXION`, `CHANGEMENT_MOT_DE_PASSE`.
- **US3 vérifiée dans Chrome (2026-10-08)** : administrateur connecté par mot de passe → entrée « Paramètres · Utilisateurs » → liste (« 1 compte ») → invitation d'Oumar Sow (« Invitation envoyée. », liste à 2 comptes) → e-mail « Invitation au backoffice du C.J.D. » (7 jours) → ouverture du lien : connecté comme Éditeur, aucune entrée « Paramètres », URL directe renvoyée à l'accueil avec « Accès réservé aux administrateurs », `GET` et `POST` `/api/admin/utilisateurs` → 403 ; retour administrateur → désactivation d'Oumar avec confirmation (« Ses sessions ouvertes seront fermées immédiatement. ») → « Compte désactivé » ; désactiver le seul administrateur → « Il doit rester au moins un administrateur actif. » ; journal : `INVITATION`, `DESACTIVATION`.
- **US4 vérifiée dans Chrome (2026-10-08)** : connexion par mot de passe → barre du compte (initiales, « Mon mot de passe » 44 px, « Se déconnecter » 44 px) → « Mon mot de passe » ouvre `/admin/mot-de-passe` → « Se déconnecter » ramène à `/admin/connexion` sans barre ; `GET /api/auth/moi` et `/api/admin/utilisateurs` → 401 ; 0 ligne `spring_session` en base.
- **Défaut découvert par les tests d'US4** : une requête **sans session** vers une route protégée créait une ligne `spring_session` (le cache de requêtes de Spring Security mémorise la requête refusée pour une redirection que l'API n'utilise pas) : de quoi remplir la table à volonté. Corrigé par un `NullRequestCache` dans `SecuriteConfig`, avec le test `uneRequeteSansSessionNeCreeAucuneSessionEnBase`.
- **Serveur de dev périmé (constat du 2026-10-08)** : lors du contrôle manuel final, le `ng serve admin` lancé en début de session servait une ancienne version du composant Utilisateurs (sans les identifiants ni les régions ajoutés après les revues), alors que le build et les tests étaient à jour. Redémarrer le serveur de dev après de gros changements de gabarits ; le build de production n'est pas concerné.
- **E2E Playwright (2026-10-09)** : `npm run e2e` → 6 exécutions (2 fichiers × mobile/bureau), 6 réussies, stables sur deux lancements consécutifs. axe-core y calcule les **contrastes réels**, ce que les tests Vitest (jsdom) ne peuvent pas faire : 0 violation WCAG 2.2 AA sur l'écran de connexion, « Vérifiez votre boîte e-mail », « lien expiré », la liste des utilisateurs, le formulaire d'invitation en erreur et la confirmation de désactivation. Les comptes `e2e-*` sont supprimés à la fin.

