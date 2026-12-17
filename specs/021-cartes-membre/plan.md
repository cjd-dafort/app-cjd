# Implementation Plan: Cartes de membre vérifiables

**Branch**: `021-cartes-membre` | **Date**: 2026-12-17 (refait d'après la spec v1.4) | **Spec**: [spec.md](spec.md)
**Input**: `specs/021-cartes-membre/spec.md` ; §2 de la spec technique ; `docs/specs-input/021-cartes-membre/plan-input.md` ; « Contexte technique » de la SPEC 021 v1.4

## Summary

Le bureau (Trésorier, Administrateur) génère pour un membre actif, à jour ou exempté, une carte au format carte bancaire (recto-verso, FR/AR) portant un numéro de membre permanent `CJD-NNNN` et un code de vérification Crockford de 60 bits encodé dans un QR code. La carte se télécharge en PDF ou en image, s'envoie par WhatsApp et s'imprime par planches A4 de 10. Une page publique du site (`/v/<code>`, `/fr|ar/verifier`) affiche le statut au moment de la consultation. Approche : un nouveau module Spring Modulith `cards`, une table `membership_card`, deux colonnes ajoutées à `member` (numéro, photo) par le module `members`, un rendu Java2D (texte arabe mis en forme par le JDK) exporté en PNG et assemblé en PDF par PDFBox, un QR ZXing, Bucket4j sur la route publique.

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)
**Primary Dependencies**:
  - API, déjà présentes : Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation), Spring Modulith, Flyway, Bucket4j, Thumbnailator, TwelveMonkeys
  - API, **ajoutées** : `com.google.zxing:core` (QR code, Apache-2.0, ~550 ko, sans dépendance) ; `org.apache.pdfbox:pdfbox` (assemblage PDF, Apache-2.0). Voir research.md R-01 pour l'écart avec OpenHTMLtoPDF cité par la v1.4.
  - Front : Angular 22 (standalone, signals), Transloco (site), Tailwind CSS 4, composant existant `ui-media-crop` (recadrage carré). Aucune dépendance front ajoutée.
**Storage**: PostgreSQL 18 ; photo du membre dans l'espace privé des médias (`PrivateDocuments`, dossier `member-photos`)
**Testing**: JUnit 5, AssertJ, Spring Boot Test + Testcontainers (PostgreSQL), Spring Modulith `verify` ; Vitest ; Playwright (390 px ET 1440 px) ; axe-core ; Lighthouse CI
**Target Platform**: VPS Linux, Docker Compose (ADR-0006) ; une seule instance d'API (limiteur en mémoire acceptable, R-05 de la spec technique)
**Project Type**: web — monorepo `api/` + `web/` (`admin`, `site`, `ui`)
**Performance Goals**: génération + aperçu < 3 s ; page de vérification < 2 s en 3G, LCP < 2,5 s ; vérification API p95 < 200 ms
**Constraints**: page publique FR/AR, RTL en propriétés logiques, `noindex`, `no-store`, sans cookie ; backoffice en français ; WCAG 2.2 AA ; aucune donnée personnelle dans le QR, les journaux ni les réponses publiques hors carte valide
**Scale/Scope**: quelques centaines de membres ; une carte active par membre et par exercice ; 2 écrans backoffice (liste, carte d'un membre), 1 page publique (2 états : saisie, résultat)

## Constitution Check

*Gate avant recherche : passé. Réévalué après conception : passé.*

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue à égalité | Carte FR/AR sur la même face ; page de vérification en FR et AR (Transloco `site`, RTL) ; message WhatsApp FR ou AR ; backoffice en français (spec technique) | ✅ |
| II. Mobile et desktop à égalité | `BO-Mobile-Carte(s)` et `BO-PC-Cartes` ; `Site-Verification` et `-Desktop` ; E2E dans les deux formats ; 360–1920 px sans défilement horizontal | ✅ |
| III. Sobre en données | Page publique rendue côté serveur, photo 256 px en JPEG, aucun traceur | ✅ |
| IV. Accessible | Statut en texte et icône, jamais par la couleur seule ; champ de saisie étiqueté ; contraste ≥ 4,5:1 | ✅ |
| V. Rien d'inventé | Récépissé, téléphone, nom du club lus dans les paramètres ; repère `[À CONFIRMER]` s'ils manquent ; textes d'attestation repris de la maquette | ✅ |
| VI. Le bureau garde la main | Génération, réémission, révocation manuelles ; seule révocation automatique : passage « Ancien » (exigée par la spec, FR-011) | ✅ |
| VII. Sécurité par défaut | 401/403 par rôle ; révocation réservée à l'Administrateur ; code 60 bits `SecureRandom` ; 20 req/min/IP ; photo jamais sous URL publique stable ; `no-store` | ✅ |
| VIII. Simple à exploiter | Aucun service ajouté ; rendu dans l'API ; polices embarquées dans le jar | ✅ |
| IX. Testé avant d'être livré | Chaque scénario d'acceptation → un test (voir tasks.md) | ✅ |
| X. Fidèle aux maquettes | Planches lues dans l'artifact avant chaque écran ; `verification-maquette` avant la PR | ✅ |

**Dépendances ajoutées** (conventions.md) : ZXing core et PDFBox, standard, maintenues, Apache-2.0, côté API (aucun poids front). Justification dans research.md R-01/R-02 et dans les messages de commit.

## Décisions de conception

Détail et alternatives : [research.md](research.md).

1. **Module `cards`** (`mr.cjd.site.cards`, paquets `api/ domain/ infra/ web/` comme les autres modules). Dépend de `members` (interface `MemberDirectory` étendue), `media` (`PrivateDocuments` n'est utilisé que par `members`), `settings` (`SettingsApi`), `common`. Le site lit la vérification par l'API publique du module ; le module `publicsite` n'est pas touché.
2. **Numéro et photo sur le membre** (v1.4, Key Entities) : migration ajoutant `member.member_number` (séquence dédiée, jamais réutilisée, attribuée à la première carte) et `member.photo_key`. Le module `members` garde la main sur ses colonnes : `MemberDirectory` expose `assignMemberNumber`, `eligibility`, `photo` ; les routes photo sont dans `MemberController`.
3. **Carte figée** : la carte copie à l'émission le nom imprimé, la catégorie et le numéro ; une modification ultérieure du registre ne change pas une carte émise (réémettre pour la mettre à jour).
4. **Statuts** : `ACTIVE | REVOKED | REPLACED` stockés ; `EXPIRED` calculé (`valid_until` dépassé) ; `NOT_FOUND` côté public. Index unique partiel `(member_id, fiscal_year) WHERE status = 'ACTIVE'`.
5. **Code** : 60 bits `SecureRandom` → 12 caractères Crockford, stockés sans tirets (`varchar(12)`, index unique) ; normalisation à la saisie ; QR = `{cjd.site-url}/v/{code}`.
6. **Rendu** : `CardRenderer` dessine recto et verso en Java2D (texte arabe mis en forme et ordonné par le JDK, polices Readex Pro / Bricolage Grotesque converties en TTF et embarquées) à 600 dpi ; PNG (recto au-dessus du verso, 300 dpi) ; PDF carte (2 pages 89,6 × 58 mm, fond perdu 2 mm) et planche A4 (2 × 5, rectos puis versos en ordre miroir, traits de coupe) assemblés par PDFBox.
7. **Révocation automatique** : `members` publie `MemberBecameFormer` (dans `members.api`) ; `cards` l'écoute de façon synchrone dans la même transaction (base-de-donnees.md, transaction unique).
8. **Alerte de retard** (décision 23) : la liste des cartes signale `dueAlert` pour une carte active dont le statut de cotisation est `PARTIAL` ou `LATE` ; aucune révocation.
9. **Vérification publique** : `GET /api/public/cards/{code}` et `/photo` ; Bucket4j 20/min/IP (même résolution d'IP que les autres limiteurs) ; compteur et date de dernière vérification incrémentés par requête JSON, sans IP ; réponse identique pour code inconnu et code mal formé.
10. **Site** : `server.ts` redirige `/v/:code` vers `/fr|ar/verifier/:code` selon `Accept-Language` et pose `noindex` + `no-store` sur `/v/**` et `/:lang/verifier/**` ; routes Angular `:lang/verifier` et `:lang/verifier/:code`.
11. **Message WhatsApp** : textes FR et AR côté API (`GET /api/admin/cards/{id}/share-message?language=`), le backoffice n'ayant pas de dictionnaire arabe ; au téléphone, `navigator.share` avec le PNG ; sur ordinateur, téléchargement du PNG puis `https://wa.me/<téléphone>?text=…`.
12. **Découpage avec 021.1** : 021 livre les routes `revoke` / `reissue`, leurs règles, la révocation automatique et des boutons simples dans la carte d'un membre (motif par liste déroulante) ; 021.1 remplacera ces boutons par la feuille mobile et le dialogue desktop de la maquette.
13. **Glossaire** (avant tout code) : Carte de membre `MembershipCard` ; Numéro de membre `memberNumber` ; Code de vérification `verificationCode` ; Révoquer `revoke` ; Réémettre `reissue` ; Remplacée `REPLACED` ; Planche `sheet` ; Motif de révocation `RevocationReason` (`LOST`, `LEFT_CLUB`, `ERROR`).

## Project Structure

### Documentation (this feature)

```text
specs/021-cartes-membre/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── cards-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── cards/
│   ├── package-info.java          # @ApplicationModule(allowedDependencies = members::api, settings::api, common)
│   ├── domain/                    # MembershipCard, CardStatus, RevocationReason, VerificationCode, CardService,
│   │                              # CardVerificationService, ShareMessages, CardErrors
│   ├── infra/                     # MembershipCardRepository, CardRenderer, QrCode, CardPdf, CardFonts,
│   │                              # CardsAuthorizations, VerificationLimiter, FormerMemberListener
│   └── web/                       # CardAdminController, MemberCardController, CardPublicController, dto/
├── members/
│   ├── api/MemberDirectory.java   # + eligibility, assignMemberNumber, photo ; MemberBecameFormer
│   ├── domain/                    # Member (+ memberNumber, photoKey), MemberService (photo, événement)
│   └── web/MemberController.java  # + PUT/GET/DELETE /api/admin/members/{id}/photo
api/src/main/resources/
├── db/migration/V021__membership_cards.sql
└── fonts/cards/                   # TTF Readex Pro (latin, arabe), Bricolage Grotesque + licences OFL
web/projects/
├── admin/src/app/pages/cards/     # cards-page (liste + panneau PC), member-card (mobile plein écran), services
├── admin/src/app/pages/members/   # lien « Carte de membre » + photo dans member-detail
├── admin/src/app/pages/dues/      # lien vers la carte depuis le registre
├── site/src/app/verify-card/      # verify-card-page (saisie + résultat), service
├── site/src/server.ts             # redirection /v/:code, en-têtes noindex / no-store
└── site/public/i18n/{fr,ar}.json  # clés verifyCard.*
```

**Structure Decision**: monorepo existant ; nouveau module API `cards` sur le modèle des modules `members` et `reports` ; écrans backoffice dans `admin/pages/cards` ; page publique dans `site`.

## Complexity Tracking

| Écart | Pourquoi | Alternative plus simple écartée parce que |
|---|---|---|
| PDFBox + Java2D au lieu d'OpenHTMLtoPDF (cité par la v1.4) | OpenHTMLtoPDF est sous LGPL (copyleft, à faire valider) et absent du projet comme de la spec technique ; Java2D met en forme l'arabe nativement | OpenHTMLtoPDF : licence copyleft et dépendance ICU4J lourde, pour un unique gabarit de taille fixe |
| Colonnes ajoutées à `member` depuis la SPEC 021 | La v1.4 place numéro et photo sur le membre ; la photo est gérée depuis la fiche | Une table à part dans `cards` dupliquerait la notion de membre et compliquerait la réémission |
