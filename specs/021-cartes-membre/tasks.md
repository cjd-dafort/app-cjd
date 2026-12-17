---
description: "Tâches de la SPEC 021 — Cartes de membre vérifiables (refaites d'après la spec v1.4)"
---

# Tasks: Cartes de membre vérifiables

**Input**: `specs/021-cartes-membre/` — plan.md, spec.md, research.md, data-model.md, contracts/cards-api.md, quickstart.md
**Tests**: obligatoires (qualite-revues.md : chaque scénario d'acceptation devient un test). Tests API dans `api/src/test/java/mr/cjd/site/cards/` (JUnit + Testcontainers, suffixe `Tests` comme `members/`), E2E dans `web/e2e/` (390 px ET 1440 px).
**Organisation** : par user story ; US1 et US3 forment le MVP (générer et vérifier).

## Format : `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [x] T001 Ajouter au glossaire `docs/glossary.md` : Carte de membre `MembershipCard` (table `membership_card`, `/api/admin/cards`), Numéro de membre `memberNumber`, Code de vérification `verificationCode`, Révoquer `revoke`, Réémettre `reissue`, Remplacée `REPLACED`, Planche `sheet`, Motif de révocation `RevocationReason` (`LOST`, `LEFT_CLUB`, `ERROR`)
- [x] T002 Ajouter `com.google.zxing:core` et `org.apache.pdfbox:pdfbox` (versions figées en propriétés, Apache-2.0) dans `api/pom.xml`
- [x] T003 [P] Convertir en TTF (fontTools) les woff2 Readex Pro latin et arabe 400/600/700 et Bricolage Grotesque de `web/projects/site/public/fonts/` vers `api/src/main/resources/fonts/cards/`, avec les fichiers de licence OFL
- [x] T004 [P] Créer le module `api/src/main/java/mr/cjd/site/cards/package-info.java` (`@ApplicationModule`, dépendances permises : `members::api`, `settings::api`, `common`) et les paquets `domain/`, `infra/`, `web/`

---

## Phase 2: Foundational (bloquant pour toutes les stories)

- [x] T005 Migration `api/src/main/resources/db/migration/V021__membership_cards.sql` : séquence `member_number_seq` ; `member.member_number integer NULL UNIQUE`, `member.photo_key text NULL` ; table `membership_card` exactement selon data-model.md (`verification_code varchar(12) NOT NULL UNIQUE`, `printed_name varchar(120) NOT NULL`, `status varchar(10)` CHECK `ACTIVE|REVOKED|REPLACED`, `revocation_reason` CHECK `LOST|LEFT_CLUB|ERROR`, `CHECK (status <> 'REVOKED' OR revocation_reason IS NOT NULL)`, `CHECK (status <> 'REPLACED' OR replaced_by IS NOT NULL)`, index unique partiel `(member_id, fiscal_year) WHERE status = 'ACTIVE'`, index `(fiscal_year, status)`)
- [x] T006 Ajouter `memberNumber` et `photoKey` à `api/src/main/java/mr/cjd/site/members/domain/Member.java` (numéro attribué une seule fois, jamais modifié)
- [x] T007 Étendre `api/src/main/java/mr/cjd/site/members/api/MemberDirectory.java` (`MemberSummary` + catégorie, numéro, `hasPhoto` ; `Eligibility` ; `eligibility`, `assignMemberNumber` idempotent via `nextval`, `photo`, `currentDueStatuses`) et créer `members/api/MemberBecameFormer.java` ; implémenter dans `members/domain/MemberDirectoryService.java` (raison « Cotisation de <mois> due : <reste> MRU » d'après `DueService.Line.dueMonths`/`remainingDue`, « Barème de cotisation à confirmer » pour `UNKNOWN_AMOUNT`, « Membre ancien » si `FORMER`)
- [x] T008 Publier `MemberBecameFormer(memberId, author)` dans `api/src/main/java/mr/cjd/site/members/domain/MemberService.java` au passage `ACTIVE → FORMER`
- [x] T009 [P] Test `api/src/test/java/mr/cjd/site/members/MemberDirectoryTests.java` : éligibilité (à jour, exempté → éligible ; partiel, retard → raison avec mois et montant ; barème absent ; ancien), numéro attribué une fois puis inchangé, numéros jamais réutilisés
- [x] T010 [P] `api/src/main/java/mr/cjd/site/cards/domain/VerificationCode.java` (génération 60 bits `SecureRandom`, Crockford, `display()` `XXXX-XXXX-XXXX`, `normalize()` : majuscules, sans tirets ni espaces, `O`→`0`, `I`/`L`→`1`, vide si invalide) + test `cards/VerificationCodeTests.java`
- [x] T011 [P] Entité `cards/domain/MembershipCard.java`, énumérations `CardStatus`, `RevocationReason`, `PublicStatus` (`VALID|EXPIRED|REVOKED|REPLACED|NOT_FOUND`, calcul dans l'ordre de data-model.md avec `Clock`), `cards/infra/MembershipCardRepository.java` (dont `incrementVerification`) + test unitaire `cards/PublicStatusTests.java` (expirée le 1er septembre 00:00 UTC, pas le 31 août 23:59)
- [x] T012 `cards/infra/CardsAuthorizations.java` (`SecurityCustomization`) : `/api/admin/cards/**` et `/api/admin/members/*/card(s)` → ADMIN, TREASURER ; `POST /api/admin/cards/*/revoke` → ADMIN ; `/api/public/cards/**` → `permitAll`
- [x] T013 Test `cards/CardsModuleTests.java` : `ApplicationModules.verify()` passe avec le module `cards` → livré dans `ModulesTests` (frontières du module `cards`).

**Checkpoint** : schéma migré, interface membres prête, `./mvnw verify` vert.

---

## Phase 3: User Story 1 — Générer la carte d'un membre à jour (P1) 🎯 MVP

**Goal** : un trésorier génère la carte d'un membre éligible et la télécharge en PDF ou PNG.
**Independent Test** : membre à jour 2026-2027 → carte générée, PDF de 2 pages, QR = URL de vérification.

### Tests US1

- [x] T014 [P] [US1] `cards/CardGenerationTests.java` : 201 avec `CJD-NNNN`, code de 12 symboles, `validUntil` 2027-08-31T23:59:59Z, journal `card.issued` sans le code (US1-2) ; 422 avec raison pour un membre en retard ou partiel (US1-3) ; 409 si carte active pour l'exercice (US1-5) ; membre ancien → 422
- [x] T015 [P] [US1] `cards/CardRenderingTests.java` : PDF de 2 pages 89,6 × 58 mm ; PNG recto au-dessus du verso ; QR décodé (ZXing) = `{site-url}/v/{code}` exactement ; nom long sur 2 lignes sans coupure de mot ; paramètre manquant → `[À CONFIRMER]` rendu
- [x] T016 [P] [US1] `members/MemberPhotoTests.java` : photo carrée enregistrée en privé (JPEG sans EXIF), 415 sur un fichier non image, 413 au-delà de la limite, `DELETE` remet les initiales → livré dans `CardGenerationTests.photoIsCroppedStoredPrivatelyAndRemovable`.
- [x] T017 [P] [US1] E2E `web/e2e/cards-generate.spec.ts` (390 px et 1440 px) : ouvrir la carte d'un membre à jour, générer, télécharger PDF et PNG ; membre en retard → bouton désactivé avec raison et lien vers l'encaissement ; ajout d'une photo → écrit (`web/e2e/cards-generate.spec.ts`), non exécuté : pile de développement requise.

### Implémentation US1

- [x] T018 [US1] Routes photo `PUT|GET|DELETE /api/admin/members/{id}/photo` dans `api/src/main/java/mr/cjd/site/members/web/MemberController.java` et `MemberService` (recadrage carré + 512 px Thumbnailator, `PrivateDocuments.store("member-photos", …)`, ancienne photo supprimée après validation)
- [x] T019 [US1] `cards/domain/CardService.java` : `generate(memberId, author)` (éligibilité, `assignMemberNumber`, code avec 3 essais en cas de collision, copie du nom et de la catégorie, `valid_until`, journal `ActivityPerformed`), `memberCard(memberId)`, `list(fiscalYear, status)` avec `dueAlert`
- [x] T020 [P] [US1] `cards/infra/QrCode.java` (ZXing, correction M, zone de silence 4 modules, dessin vectoriel dans un `Graphics2D`)
- [x] T021 [P] [US1] `cards/infra/CardFonts.java` (chargement des TTF de `fonts/cards/`, échec explicite si absent)
- [x] T022 [US1] `cards/infra/CardRenderer.java` : recto et verso Java2D à 600 dpi d'après la planche `Carte-Membre` de l'artifact (logo et nom FR/AR depuis `SettingsApi`, « Carte de membre / بطاقة عضو », photo ou initiales sur fond bleu, nom sur 2 lignes puis réduction, catégorie, numéro, exercice, validité, QR ≥ 18 mm, code lisible ; verso : attestation FR/AR, mode de vérification, récépissé, contact du club, `[À CONFIRMER]` si vide)
- [x] T023 [US1] `cards/infra/CardPdf.java` : PDF d'une carte (2 pages 89,6 × 58 mm, fond perdu 2 mm) et PNG (recto au-dessus du verso, 300 dpi) avec PDFBox/ImageIO
- [x] T024 [US1] `cards/web/MemberCardController.java` (`GET /api/admin/members/{id}/card`, `POST /api/admin/members/{id}/cards`) et `cards/web/CardAdminController.java` (`GET /api/admin/cards`, `card.pdf`, `card.png`, `no-store`, `Content-Disposition`) + DTO `cards/web/dto/` conformes à contracts/cards-api.md
- [x] T025 [US1] Service front `web/projects/admin/src/app/pages/cards/cards.service.ts` (appels du contrat, téléchargements en `Blob`)
- [x] T026 [US1] Composant `web/projects/admin/src/app/pages/cards/member-card.ts|html` d'après `BO-Mobile-Carte` (plein écran mobile) et le panneau droit de `BO-PC-Cartes` : aperçu (PNG), bouton « Générer la carte » ou raison + lien vers l'encaissement, téléchargements PDF / image, photo (`ui-media-crop` en 1:1) ; composants communs dans `web/projects/ui` s'ils apparaissent sur deux écrans
- [x] T027 [US1] Écran liste `web/projects/admin/src/app/pages/cards/cards-page.ts|html` d'après `BO-Mobile-Cartes` / `BO-PC-Cartes` (filtres exercice et statut, alerte « carte active, cotisation en retard », panneau droit en desktop), routes `cards` et `cards/:memberId` dans `web/projects/admin/src/app/app.routes.ts`, entrée « Cartes de membre » du menu Finances (`admin/src/app/layout/`)
- [x] T028 [US1] Liens vers la carte depuis `web/projects/admin/src/app/pages/members/member-detail.ts` et `web/projects/admin/src/app/pages/dues/` (registre des cotisations)
- [x] T029 [P] [US1] Tests Vitest `member-card.spec.ts` et `cards-page.spec.ts` (bouton désactivé avec raison, filtres, alerte) + axe

**Checkpoint** : US1 utilisable seule (la vérification publique répond via US3).

---

## Phase 4: User Story 3 — Vérifier une carte (P1) 🎯 MVP

**Goal** : toute personne vérifie une carte par QR ou par saisie du code, en FR ou AR.
**Independent Test** : cartes valide, expirée, révoquée → bon statut affiché.

### Tests US3

- [x] T030 [P] [US3] `cards/CardVerificationTests.java` : `VALID` avec nom imprimé, numéro, catégorie FR/AR, validité, `hasPhoto`, sans téléphone, e-mail, montant ni identifiant (US3-1) ; `EXPIRED`, `REVOKED`, `REPLACED` avec `card` nul (US3-2) ; code en minuscules sans tirets avec `O` accepté (US3-3) ; code inconnu et code mal formé → même réponse `NOT_FOUND` (US3-4) ; compteur et date incrémentés ; photo servie seulement si `VALID` ; en-têtes `no-store` et `noindex`
- [x] T031 [P] [US3] `cards/CardVerificationLimitTests.java` : 21ᵉ requête en une minute depuis la même IP → 429 « Réessayez dans une minute. » + `Retry-After` ; aucune IP dans les journaux ni en base → livré dans `CardVerificationTests.twentyFirstVerificationInAMinuteIsRefused` et `CardListTests.noIpAddressIsStored`.
- [x] T032 [P] [US3] E2E `web/e2e/cards-verify.spec.ts` (390 px et 1440 px, FR et AR) : `/v/<code>` redirige selon `Accept-Language`, statuts valide / révoquée / introuvable, saisie manuelle, `dir="rtl"` en arabe, en-têtes `X-Robots-Tag: noindex`, axe → écrit, non exécuté : pile de développement requise.

### Implémentation US3

- [x] T033 [US3] `cards/domain/CardVerificationService.java` (normalisation, statut public, incrément du compteur, photo 256 px)
- [x] T034 [US3] `cards/infra/VerificationLimiter.java` sur le modèle de `auth/infra/AttemptLimiter.java` (20/min/IP, table bornée, propriétés `cjd.cards.verify-max` et `cjd.cards.entries-max` dans `api/src/main/resources/application.yml`)
- [x] T035 [US3] `cards/web/CardPublicController.java` : `GET /api/public/cards/{code}` et `/{code}/photo`
- [x] T036 [US3] `web/projects/site/src/server.ts` : redirection 302 de `/v/:code` selon `Accept-Language` ; `noindex`, `no-store`, `no-referrer` sur `/v/**` et `/:lang/verifier/**` ; exclusion de `isCacheablePage`
- [x] T037 [US3] Page `web/projects/site/src/app/verify-card/verify-card-page.ts|html` + `verify-card.service.ts` d'après `Site-Verification(-AR)` et `Site-Verification-Desktop(-AR)` : saisie du code (champ étiqueté), résultat (statut en texte et icône, photo seulement si valide, invitation à contacter le club pour « introuvable », message de limite), `meta robots noindex` ; routes `:lang/verifier` et `:lang/verifier/:code` dans `web/projects/site/src/app/app.routes.ts` et `app.routes.server.ts` (rendu serveur, pas de prérendu)
- [x] T038 [US3] Clés `verifyCard.*` dans `web/projects/site/public/i18n/fr.json` et `ar.json` (mêmes clés), propriétés CSS logiques
- [x] T039 [P] [US3] Test Vitest `verify-card-page.spec.ts` (5 statuts, saisie, AR) + axe ; page absente du `sitemap.xml`

**Checkpoint** : MVP complet — générer puis scanner.

---

## Phase 5: User Story 2 — Remettre la carte (P1)

**Goal** : envoyer par WhatsApp (téléphone, ordinateur) et imprimer des planches A4.
**Independent Test** : envoi au téléphone et sur ordinateur ; planche de 3 cartes.

- [x] T040 [P] [US2] `cards/CardSheetTests.java` : 12 cartes → 4 pages A4 (rectos 10, versos 10 en ordre miroir par ligne, rectos 2, versos 2), traits de coupe ; carte révoquée ou plus de 100 identifiants → 422 ; journal `card.sheet.printed`
- [x] T041 [P] [US2] `cards/CardShareMessageTests.java` : message FR et AR contenant le lien de vérification, numéro au format WhatsApp ou nul, aucune donnée de cotisation
- [x] T042 [US2] Planche A4 dans `cards/infra/CardPdf.java` et route `POST /api/admin/cards/sheet.pdf` dans `CardAdminController.java`
- [x] T043 [US2] `cards/domain/ShareMessages.java` (textes FR/AR de la maquette, `[À CONFIRMER]` si absents) et route `GET /api/admin/cards/{id}/share-message?language=`
- [x] T044 [US2] Bouton « Envoyer sur WhatsApp » dans `member-card.ts` (choix FR/AR, FR par défaut ; `navigator.share` avec le PNG si `canShare`, sinon téléchargement + `https://wa.me/…?text=…`) ; sélection multiple et « Imprimer une planche » dans `cards-page.ts`
- [x] T045 [P] [US2] E2E `web/e2e/cards-deliver.spec.ts` (390 px avec `navigator.share` simulé, 1440 px avec ouverture de `wa.me` interceptée) et planche téléchargée ; Vitest associé → écrit (`web/e2e/cards-deliver.spec.ts`), non exécuté : pile de développement requise.

---

## Phase 6: User Story 4 — Révoquer ou remplacer une carte (P1)

**Goal** : révocation (ADMIN, motif), réémission (TREASURER, ADMIN), révocation automatique au passage « Ancien ». Feuilles et dialogues dessinés : SPEC 021.1.
**Independent Test** : révoquer → « Carte révoquée » ; réémettre → ancienne « Remplacée » ; membre « Ancien » → carte révoquée.

- [x] T046 [P] [US4] `cards/CardRevocationTests.java` : révocation avec motif → `REVOKED`, vérification « révoquée » au scan suivant (US4-1, SC-004) ; motif absent → 422 ; carte non active → 409 ; trésorier → 403 (US4-4) ; journal `card.revoked`
- [x] T047 [P] [US4] `cards/CardReissueTests.java` : nouvelle carte, nouveau code, même numéro, ancienne `REPLACED` avec `replaced_by` (US4-2) ; membre devenu non éligible → 422 ; journal `card.reissued` → livré dans `CardRevocationTests.reissueReplacesTheOldCardAndIsLogged` et `CardGenerationTests.memberNumberStaysTheSameAcrossCards`.
- [x] T048 [P] [US4] `cards/FormerMemberRevocationTests.java` : passage « Ancien » → carte `REVOKED` motif `LEFT_CLUB` dans la même transaction (US4-3) ; retour « Actif » → la carte reste révoquée, nouvelle génération possible avec le même numéro → livré dans `CardRevocationTests.formerMemberLosesTheCard…` et `anonymizedMemberLosesTheCard`.
- [x] T049 [US4] `revoke` et `reissue` dans `cards/domain/CardService.java` (transaction unique, `@Version`) et routes `POST /api/admin/cards/{id}/revoke|reissue` dans `CardAdminController.java`
- [x] T050 [US4] `cards/infra/FormerMemberListener.java` (`@EventListener` synchrone sur `MemberBecameFormer`)
- [x] T051 [US4] Boutons simples « Réémettre » (trésorier, administrateur) et « Révoquer » + liste de motifs (administrateur seulement) dans `member-card.ts`, historique des cartes ; E2E `web/e2e/cards-revoke.spec.ts` (390 px et 1440 px, puis statut public)

---

## Phase 7: User Story 5 — Ne voir que ce que mon rôle permet (P1)

- [x] T052 [P] [US5] `cards/CardsAuthorizationTests.java` : chaque route admin → 401 sans session, 403 Éditeur, 2xx Trésorier et Administrateur (sauf `revoke`) ; routes photo membres idem → livré dans `CardGenerationTests.routesNeedASessionAndATreasurerOrAdmin` (401/403) et `CardRevocationTests` (403 Trésorier sur revoke) ; 2xx couverts par les autres tests.
- [x] T053 [US5] Garde de rôle Finances sur les routes `cards` (`app.routes.ts`) et entrée de menu masquée pour l'Éditeur ; E2E `web/e2e/cards-roles.spec.ts` → garde `roleGuard('TREASURER')` et menu : `navigation.service.spec.ts` ; E2E du menu éditeur dans `web/e2e/cards-revoke.spec.ts` (non exécuté).

---

## Phase 8: Polish & transverse

- [x] T054 [P] Mettre à jour `docs/reference/specification-technique-cjd.md` (module `cards`, routes, dépendances ZXing et PDFBox) et ajouter une ADR si le choix PDFBox/Java2D l'exige (`docs/adr/`) → ADR-0010, §4.1, §7.1, §16.
- [x] T055 [P] Données de démonstration facultatives : cartes de démo dans `api/src/main/resources/db/demo/` seulement si la SPEC 025 le prévoit, sinon rien → rien : la SPEC 025 ne prévoit pas de cartes.
- [x] T056 Vérifier 360–1920 px sans défilement horizontal et budget front (`npm run build`) ; Lighthouse de la page de vérification (mobile 4G lente et desktop : LCP < 2,5 s, accessibilité ≥ 95) → 2026-12-17 : build sans alerte de budget ; balayage `widths` vert (backoffice dont Cartes, `/fr`, `/ar`) ; page de vérification FR/AR (carte valide, formulaire vide, code inconnu) sans défilement aux 6 largeurs ; Lighthouse (build SSR, profils du dépôt, SEO écarté car la page est `noindex`) : mobile LCP 1,66–2,16 s, perf 95, accessibilité 100 ; desktop LCP 0,37–0,53 s, perf 100, accessibilité 100 ; poids 253–277 ko.
- [x] T057 Parcourir quickstart.md (scénarios 1 à 15) et noter les écarts → 2026-12-17, sans écart fonctionnel :
  - automatisés (verts) : 1 (E2E generate, PDF 2 pages), 5 (CardRenderingTests, 12 cartes = 4 pages), 6, 8, 9 (E2E verify), 10-12 (CardRevocationTests, E2E revoke), 13 (E2E revoke, Éditeur), 15 (PublicStatusTests, CardVerificationTests) ;
  - vérifiés en direct (pile locale, base de dev existante, sans données de démo) : 2 (raison « Cotisations dues depuis septembre : 1 500 MRU », bouton désactivé, lien d'encaissement) ; 3 (initiales puis photo recadrée sur la carte) ; 4 (ordinateur : PNG téléchargé, WhatsApp Web prérempli en FR puis en AR) ; 7 (`dpcsfljz5oq3` pour `DPCS-F1JZ-50Q3` → « Carte valide ») ; 14 (API : 429 à la 21ᵉ ; site : « Réessayez dans une minute »).
  - à savoir : en local sans Caddy, tous les appels SSR partagent l'adresse du serveur SSR pour la limite de 20/min ; en production l'adresse du visiteur est transmise (`X-Forwarded-For` posé par Caddy, `forward-headers-strategy: native`).
  - le prérequis « `CJD_DEMO_MODE=true` » du quickstart échoue sur une base de dev déjà remplie (refus voulu de la SPEC 025) ; les parcours n'en ont pas besoin.
- [x] T058 Revues avant PR : `revue-spec`, `revue-securite`, `revue-a11y-rtl` faites, points bloquants corrigés ; vérification de la maquette faite (lecture de l'artifact autorisée), lots A, B et C partiel appliqués (voir plus bas).

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (bloquante) → US1 → US3 → US2, US4 (parallélisables entre elles) → US5 → Polish.
- US3 a besoin de cartes émises (US1) pour ses tests de bout en bout ; ses tests API créent leurs cartes par le dépôt.
- US4 dépend de US1 (cartes) et de T008 (événement).
- Dans chaque story : tests d'abord (qui échouent), puis domaine → infra → web → front.

## Parallel Example

```text
# Phase 2 : T009, T010, T011 en parallèle après T005-T008
# US1 : T014, T015, T016, T017 (tests) puis T020 et T021 en parallèle avant T022
# US3 : T030, T031, T032 en parallèle ; T036 (site) en parallèle de T033-T035 (API)
```

## Implementation Strategy

1. MVP : Phases 1-2, US1, US3 → générer et vérifier une carte ; valider quickstart 1-3 et 6-8.
2. Ajouter US2 (remise), puis US4 (révocation, réémission, automatique), puis US5.
3. Polish, revues, PR (sur demande de l'utilisateur).

## Suites des revues (2026-12-17)

- revue-securite B1 : le rendu serveur transmet l'adresse du visiteur (`X-Forwarded-For` posé par Caddy) à l'API (`ApiBaseBackend`) ; sinon tous les visiteurs partageaient la limite de 20/min du conteneur `site`.
- revue-securite M1 : un membre anonymisé perd son nom sur toutes ses cartes (`MemberAnonymized`).
- revue-securite M2/M3 : photo refusée au-delà de 40 Mpx avant décodage ; limite Caddy de 17 Mo sur `PUT /api/admin/members/*/photo`.
- revue-a11y-rtl : boutons de photo focusables, région `role="status"` permanente et focus sur le résultat, heure de vérification tirée de l'en-tête `Date` de l'API (même valeur à l'hydratation, une seule vérification comptée par visite).
- revue-spec : test API des filtres de la liste et de l'absence d'adresse IP (`CardListTests`) ; tâches alignées sur les fichiers réels.

## Vérification de la maquette (2026-12-17, lots validés par l'utilisateur)

- Lot A : panneau de la carte sur ordinateur dans l'ordre de BO-PC-Cartes (Code / Émise le / Vérifications / Cotisation, PDF et PNG, WhatsApp en contour vert, page de vérification, Réémettre / Révoquer avec la phrase d'aide).
- Lot B : sur téléphone (BO-Mobile-Carte), WhatsApp vert plein et « Gérer la carte » en trois boutons empilés (Changer la photo, Réémettre (carte perdue), Révoquer la carte).
- Lot C (partiel) : ordre des filtres mobiles de la maquette ; libellé « Code » sur la page de vérification.
- Écarts assumés : choix « Langue du message » (hors maquette, [À CONFIRMER]) ; « Ajouter une photo » au lieu de « Ajouter » ; « Générer une nouvelle carte » sur une carte révoquée ; pas de date d'échéance sur une carte expirée (détails réservés aux cartes valides) ; motifs de révocation de la planche téléphone (Carte perdue / Départ du club / Erreur de saisie).
