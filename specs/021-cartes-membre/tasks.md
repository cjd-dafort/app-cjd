# Tasks: Cartes de membre vérifiables

**Input**: `specs/021-cartes-membre/` (spec.md, plan.md, research.md, data-model.md, contracts/cards-api.md, quickstart.md)

**Prérequis bloquants** : SPEC 014 (table `member`, module `members`) et SPEC 003 (`StockageMedias`, module `media`) livrées. Les planches *BO · Mobile · Carte* et *BO · PC · Cartes* doivent être lues dans l'artifact de maquette avant chaque écran ; si elles restent illisibles, le signaler et ne rien inventer.

**Tests** : requis (CLAUDE.md : chaque scénario d'acceptation devient un test). Écrire chaque test avant son implémentation et le voir échouer.

**Organisation** : par user story (US1 à US4, toutes P2). Ordre d'implémentation : US1 → US3 → US2 → US4 (US3 dépend de la carte émise par US1 ; US2 et US4 ajoutent des garde-fous sur des routes déjà créées).

## Format : `[ID] [P?] [Story] Description`

- **[P]** : parallélisable (fichiers différents, sans dépendance sur une tâche incomplète)
- **[Story]** : US1 à US4 (phases utilisateur uniquement)

---

## Phase 1 : Setup

**But** : préparer le terrain sans code de fonctionnalité.

- [ ] T001 Ajouter la ligne « Carte de membre → `MembershipCard`, table `membership_card` (paquet `cards`) » dans `docs/glossary.md` (CLAUDE.md : terme ajouté avant de coder)
- [ ] T002 [P] Ajouter la dépendance ZXing `core` (version figée, Apache-2.0) dans `api/pom.xml` et justifier dans `specs/021-cartes-membre/plan.md` (déjà rédigé) et le message de commit
- [ ] T003 [P] Créer le squelette du paquet `api/src/main/java/mr/cjd/site/cards/` avec `api/` (interfaces publiques) et `internal/` (vide) ; vérifier le nom de paquet racine existant dans `api/src/main/java`
- [ ] T004 [P] Créer le dossier `web/projects/admin/src/app/pages/cards/` et `web/projects/site/src/app/pages/verify-card/` avec un `README` vide supprimé avant commit (ou fichiers `.gitkeep`)

---

## Phase 2 : Fondations (bloquantes)

**But** : schéma, module et règles communes. Aucune story ne démarre avant la fin de cette phase.

- [ ] T005 Créer la migration `api/src/main/resources/db/migration/V0NN__membership_cards.sql` avec `NN` = prochain numéro libre (actuellement `V010` est réservé aux actualités : prendre le suivant) ; table `membership_card` exactement telle que décrite dans `specs/021-cartes-membre/data-model.md` : `status CHECK (status IN ('VALID', 'REVOKED'))`, `school_year CHECK (school_year BETWEEN 2000 AND 2100)`, `verification_token CHECK (char_length(verification_token) = 43)`, index unique partiel `(member_id, school_year) WHERE status = 'VALID'`, contraintes de cohérence REVOKED/VALID
- [ ] T006 Ajouter le test d'intégration de migration dans `api/src/test/java/mr/cjd/site/cards/MembershipCardMigrationIT.java` : insertion valide, rejet d'un statut hors liste, rejet d'un doublon de carte valide pour un même membre et un même exercice, rejet d'un jeton de longueur ≠ 43
- [ ] T007 Implémenter l'entité `MembershipCard` dans `api/src/main/java/mr/cjd/site/cards/internal/MembershipCard.java` (champs de data-model.md, `@Version` sur `version`, aucune colonne d'adresse ou de téléphone)
- [ ] T008 [P] Implémenter `CardTokenGenerator` dans `api/src/main/java/mr/cjd/site/cards/internal/CardTokenGenerator.java` : 32 octets `SecureRandom`, encodage base64url sans remplissage (43 caractères) ; test unitaire `api/src/test/java/mr/cjd/site/cards/CardTokenGeneratorTest.java` (longueur, caractères autorisés, deux appels distincts)
- [ ] T009 [P] Implémenter `CardStatusPresenter` dans `api/src/main/java/mr/cjd/site/cards/internal/CardStatusPresenter.java` : calcul du statut présenté (VALID, REVOKED, EXPIRED, UNKNOWN) selon le tableau de `data-model.md` ; test unitaire `api/src/test/java/mr/cjd/site/cards/CardStatusPresenterTest.java` couvrant les quatre cas et la frontière de fin d'exercice
- [ ] T010 Déclarer l'interface publique `api/src/main/java/mr/cjd/site/cards/api/CardIssuance.java` (`issue`, `revoke`, `reissue`) et `api/src/main/java/mr/cjd/site/cards/api/CardVerification.java` (`verify`) ; vérifier avec le test Modulith `api/src/test/java/mr/cjd/site/ModulithStructureTest.java` que `cards` ne dépend que de `members` et `media` par leurs API publiques
- [ ] T011 Ajouter les règles de rôle dans la chaîne de sécurité pour `/api/admin/cartes/**` → `ADMIN` ou `TRESORIER`, et `/api/public/cartes/**` en `permitAll` (fichier de configuration existant de SPEC 001, `api/src/main/java/mr/cjd/site/common/SecurityConfig.java` à localiser)
- [ ] T012 Configurer la limitation de débit Bucket4j par IP sur `/api/public/cartes/**` dans `api/src/main/java/mr/cjd/site/cards/internal/PublicCardRateLimitFilter.java` (même configuration de principe que SPEC 009)

**Checkpoint** : schéma, entité, interfaces, règles de rôle et limitation de débit en place ; `./mvnw verify` vert.

---

## Phase 3 : US1 — Émettre une carte de membre (P2) 🎯 MVP

**But** : un trésorier génère une carte recto-verso avec photo et QR code, voit l'aperçu, puis l'envoie.

**Test indépendant** : pour un membre actif du registre, générer la carte ; elle affiche le nom, le numéro et un QR code.

### Tests US1 (écrire d'abord, voir échouer)

- [ ] T013 [P] [US1] Test d'intégration `api/src/test/java/mr/cjd/site/cards/IssueCardIT.java` : scénario 1 (émission valide → 201, numéro au format convenu, jeton de 43 caractères, `verificationUrl` présent, aperçu PDF non vide)
- [ ] T014 [P] [US1] Test d'intégration `api/src/test/java/mr/cjd/site/cards/DuplicateCardIT.java` : scénario 2 (deuxième émission pour le même membre et exercice → 409, message « réémettre ? »)
- [ ] T015 [P] [US1] Test d'intégration `api/src/test/java/mr/cjd/site/cards/IssueCardRoleIT.java` : Éditeur → 403 sur `POST /api/admin/cartes` et `GET /api/admin/cartes`, anonyme → 401
- [ ] T016 [P] [US1] Test E2E `web/e2e/cards-issue.spec.ts` : scénario 1 du quickstart au format mobile 390 px puis desktop 1440 px (aperçu visible avant envoi, aucun défilement horizontal)
- [ ] T017 [P] [US1] Test unitaire `web/projects/admin/src/app/pages/cards/card-issue.spec.ts` : formulaire bloqué sans membre ; photo refusée si > 2 Mo ou format hors JPEG/PNG/WebP

### Implémentation US1

- [ ] T018 [US1] Implémenter le service `CardIssuanceService` dans `api/src/main/java/mr/cjd/site/cards/internal/CardIssuanceService.java` : contrôle du membre via l'API publique de `members`, numéro de carte, jeton, stockage de la photo via `StockageMedias` en privé (`prive/cartes/`) ; implémente `CardIssuance`
- [ ] T019 [US1] Implémenter la génération du QR code SVG dans `api/src/main/java/mr/cjd/site/cards/internal/QrCodeRenderer.java` (ZXing), contenu = URL de vérification uniquement (jamais l'identifiant interne)
- [ ] T020 [US1] Créer le template recto-verso `api/src/main/resources/templates/cards/card.html` (Thymeleaf, FR, CSS imprimable) et le rendu PDF `api/src/main/java/mr/cjd/site/cards/internal/CardPdfRenderer.java` (OpenHTMLtoPDF)
- [ ] T021 [US1] Implémenter le contrôleur admin `api/src/main/java/mr/cjd/site/cards/internal/CardAdminController.java` : `GET /api/admin/cartes`, `POST /api/admin/cartes` (multipart, 400 si photo invalide), `GET /api/admin/cartes/{id}`, `GET /api/admin/cartes/{id}/apercu.pdf` (`Cache-Control: private, no-store`)
- [ ] T022 [US1] Gérer le 409 de l'unicité partielle (capture de `DataIntegrityViolationException` et message FR) dans `CardIssuanceService`
- [ ] T023 [US1] Écran liste et émission côté backoffice : `web/projects/admin/src/app/pages/cards/cards-list.page.ts` et `card-issue.page.ts` (mobile : liste en cartes ; PC : tableau) ; utiliser les composants de `web/projects/ui` s'ils existent (vérifier `ui/src/public-api.ts`)
- [ ] T024 [US1] Aperçu et bouton « Envoyer » (WhatsApp `https://wa.me/...` et e-mail) dans `web/projects/admin/src/app/pages/cards/card-preview.component.ts` ; tous les libellés dans les dictionnaires `web/projects/admin/src/i18n/*.json`
- [ ] T025 [US1] Ajouter l'entrée « Cartes » au menu Finances (visible Administrateur et Trésorier uniquement) dans la coque (SPEC 016)

**Checkpoint** : US1 fonctionne seule : émission, aperçu, envoi, unicité. Tous les tests US1 verts.

---

## Phase 4 : US3 — Vérifier une carte en ligne (P2)

**But** : une personne scanne le QR code sans compte et voit le statut, en FR ou en AR.

**Test indépendant** : scanner le QR d'une carte valide depuis un téléphone ; « Carte valide », nom, numéro et photo, en FR et en AR.

### Tests US3 (écrire d'abord)

- [ ] T026 [P] [US3] Test d'intégration `api/src/test/java/mr/cjd/site/cards/VerifyCardIT.java` : scénario 1 (carte valide → statut VALID, nom, numéro, photoUrl ; aucun téléphone ni e-mail dans la réponse)
- [ ] T027 [P] [US3] Test d'intégration `api/src/test/java/mr/cjd/site/cards/UnknownTokenIT.java` : scénario 2 (jeton inconnu et jeton mal formé → même réponse 200 `{ "status": "UNKNOWN" }`, pas d'énumération)
- [ ] T028 [P] [US3] Test d'intégration `api/src/test/java/mr/cjd/site/cards/PublicLeakIT.java` : aucune donnée de membre dans la réponse publique hors statut, nom, numéro, photo ; aucun `member.id` ni `verification_token` dans les journaux (capture du logger)
- [ ] T029 [P] [US3] Test E2E `web/e2e/cards-verify.spec.ts` : scénario 3 du quickstart en FR (`/fr/verifier/<jeton>`) et en AR (`/ar/verifier/<jeton>`), mise en page RTL, mobile et desktop
- [ ] T030 [P] [US3] Test de rate limit `api/src/test/java/mr/cjd/site/cards/PublicRateLimitIT.java` : dépassement → 429

### Implémentation US3

- [ ] T031 [US3] Implémenter `CardVerificationService` dans `api/src/main/java/mr/cjd/site/cards/internal/CardVerificationService.java` (implémente `CardVerification`) : recherche par jeton, statut via `CardStatusPresenter`, réponse uniforme pour UNKNOWN
- [ ] T032 [US3] Implémenter le contrôleur public `api/src/main/java/mr/cjd/site/cards/internal/CardPublicController.java` : `GET /api/public/cartes/{jeton}` et `GET /api/public/cartes/{jeton}/photo` (`Cache-Control: no-store`, 404 si pas de photo)
- [ ] T033 [US3] Page publique bilingue `web/projects/site/src/app/pages/verify-card/verify-card.page.ts` (rendu serveur, sans JavaScript requis pour l'affichage du statut) ; route `/fr/verifier/:jeton` et `/ar/verifier/:jeton`
- [ ] T034 [US3] Textes FR et AR dans `web/projects/site/src/i18n/fr.json` et `ar.json` : « Carte valide », « Carte révoquée », « Carte expirée », « Carte inconnue » ; mise en page avec propriétés CSS logiques uniquement
- [ ] T035 [US3] Vérifier l'accessibilité de la page (axe-core, statut lisible sans couleur seule) et le budget Lighthouse (LCP < 2,5 s en 4G lente) via `web/e2e/cards-verify.spec.ts`

**Checkpoint** : US3 fonctionne seule : la vérification publique est indépendante du backoffice. Tous les tests US3 verts.

---

## Phase 5 : US2 — Révoquer une carte (P2)

**But** : révoquer une carte perdue ou n'ayant plus lieu d'être ; la page publique l'indique.

**Test indépendant** : révoquer une carte valide, puis la vérifier : « révoquée », sans donnée sur le membre.

### Tests US2 (écrire d'abord)

- [ ] T036 [P] [US2] Test d'intégration `api/src/test/java/mr/cjd/site/cards/RevokeCardIT.java` : scénario 1 (carte valide → REVOKED, `revoked_at` et `revoked_by` renseignés, action journalisée dans `audit_log` de SPEC 011 si présent)
- [ ] T037 [P] [US2] Test d'intégration `api/src/test/java/mr/cjd/site/cards/RevokedVerificationIT.java` : scénario 2 (carte révoquée → statut REVOKED, aucune donnée sur le membre)
- [ ] T038 [P] [US2] Test d'intégration `api/src/test/java/mr/cjd/site/cards/ReissueCardIT.java` : réémission révoque l'ancienne et émet la nouvelle dans la même transaction ; deuxième révocation d'une carte déjà révoquée → 409
- [ ] T039 [P] [US2] Test E2E `web/e2e/cards-revoke.spec.ts` : révocation depuis la fiche au format mobile et desktop, puis vérification publique affiche « révoquée »

### Implémentation US2

- [ ] T040 [US2] Implémenter `revoke` et `reissue` dans `CardIssuanceService` (transaction unique, verrou optimiste via `@Version`)
- [ ] T041 [US2] Ajouter les routes `POST /api/admin/cartes/{id}/revocation` et `POST /api/admin/cartes/{id}/reemission` dans `CardAdminController` (409 si déjà révoquée)
- [ ] T042 [US2] Écran « Carte d'un membre » (aperçu, révocation, réémission) dans `web/projects/admin/src/app/pages/cards/card-detail.page.ts` (mobile : plein écran ; PC : panneau de droite, planche *BO · PC · Cartes*)

**Checkpoint** : US2 fonctionne : une carte révoquée n'est plus vérifiable comme valide.

---

## Phase 6 : US4 — Ne voir que ce que mon rôle permet (P2)

**But** : l'Éditeur ne voit ni l'écran Cartes ni l'API ; le Trésorier et l'Administrateur y accèdent.

**Test indépendant** : se connecter comme Éditeur puis comme Trésorier, comparer l'accès.

### Tests US4 (écrire d'abord)

- [ ] T043 [P] [US4] Test d'intégration `api/src/test/java/mr/cjd/site/cards/CardRoleIT.java` : Éditeur → 403 sur toutes les routes `/api/admin/cartes/**` (liste, émission, détail, aperçu, révocation, réémission) ; Trésorier et Administrateur → 2xx
- [ ] T044 [P] [US4] Test E2E `web/e2e/cards-roles.spec.ts` : l'entrée « Cartes » n'apparaît pas dans le menu d'un Éditeur ; l'URL directe renvoie vers une page 403

### Implémentation US4

- [ ] T045 [US4] Contrôle de rôle côté front : garde de route `web/projects/admin/src/app/guards/finance-role.guard.ts` réutilisée pour les écrans Cartes
- [ ] T046 [US4] Vérifier que la coque (SPEC 016) n'affiche pas l'entrée Cartes aux Éditeurs (fichier de navigation existant de la coque)

**Checkpoint** : US4 fonctionne : aucun accès Éditeur, quel que soit le chemin.

---

## Phase N : Polish & transverse

- [ ] T047 [P] Mettre à jour `docs/reference/specification-technique-cjd.md` section 16 (correspondance specs → modules) : ligne 021 → module `cards`, front `admin/cards` et `site/verify-card`
- [ ] T048 [P] Mettre à jour `docs/adr` si un choix non prévu est pris pendant l'implémentation (ex. ZXing), sinon ne rien ajouter
- [ ] T049 Lancer `specs/021-cartes-membre/quickstart.md` de bout en bout (scénarios 1 à 6) et noter les écarts
- [ ] T050 Audit de sécurité : `revue-securite` sur le diff de la branche ; vérifier en particulier le consentement à la diffusion publique de la photo (point de vigilance de `spec.md`, à valider par le bureau)
- [ ] T051 Audit bilingue et RTL : `revue-a11y-rtl` sur le diff front
- [ ] T052 Revue de conformité : `revue-spec` sur le diff, contre `spec.md` (FR-001 à FR-012, SC-001 à SC-005)
- [ ] T053 Vérifier le budget et les écarts Lighthouse « mobile 4G lente » et « desktop » (SC-004) ; consigner dans `specs/021-cartes-membre/checklists/requirements.md`

---

## Dépendances

- **Setup (Phase 1)** : aucune dépendance
- **Fondations (Phase 2)** : dépend de Setup ; bloque toutes les stories
- **US1** : dépend des Fondations ; MVP
- **US3** : dépend de US1 (une carte doit exister) mais reste testable seule avec un jeu de données de démonstration
- **US2** : dépend de US1 (routes créées)
- **US4** : dépend de US1 et US2 (toutes les routes existent)
- **Polish** : après toutes les stories

### Dans chaque story

- Tests d'abord, voir échouer
- Entité et services avant contrôleurs
- Contrôleurs avant écrans
- Story terminée avant la suivante

## Exemples de parallélisme

```bash
# Phase 1
Tâche T002 (dépendance ZXing) et T003 (squelette Java) et T004 (dossiers front) en parallèle

# US1 : tous les tests en parallèle
T013, T014, T015, T016, T017

# US3 : tous les tests en parallèle
T026, T027, T028, T029, T030
```

## Stratégie

**MVP** : Phases 1, 2 et 3 (US1). La carte est émise, prévisualisée et envoyée ; la vérification publique (US3) suit immédiatement après.

**Livraison incrémentale** : US1 → US3 → US2 → US4 → Polish. Chaque story est testée seule avant la suivante.

**Points à ne pas oublier** : le consentement à la photo publique, l'aperçu qui reste obligatoire avant envoi, et les deux formats (mobile 390 px ET desktop 1440 px) pour chaque écran.
