# Implementation Plan: Cartes de membre vérifiables

**Branch**: `021-cartes-membre` | **Date**: 2026-10-30 | **Spec**: [spec.md](spec.md)
**Input**: `specs/021-cartes-membre/spec.md` ; entrée technique `docs/specs-input/021-cartes-membre/plan-input.md`

## Summary

Le bureau (Administrateur et Trésorier) émet, pour un membre du registre (SPEC 014, table `member`), une carte recto-verso au numéro unique, avec photo et QR code. Le QR code renvoie à une page publique, sans compte, qui indique si la carte est valide, révoquée, expirée ou inconnue, et n'affiche que le nom, le numéro, le statut et la photo. Approche : un module Spring Modulith `cards`, une seule table, un jeton aléatoire par carte, un PDF recto-verso (OpenHTMLtoPDF, comme SPEC 015), et une route publique limitée en débit.

## Technical Context

**Language/Version**: Java 25 pour l'API ; TypeScript 6 pour le front (Node.js ≥ 24.15)
**Primary Dependencies**:
  - API : Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation), Spring Modulith, Flyway, Bucket4j, Thumbnailator (déjà présents) ; **ajout** : ZXing `core` (QR code, Apache-2.0, sans dépendance transitive lourde) et OpenHTMLtoPDF + Thymeleaf (déjà prévus pour SPEC 015 ; à ajouter ici si 015 n'est pas livrée)
  - Front : Angular 22 (standalone, signals), Transloco, Tailwind CSS 4 — écran backoffice et page publique `site`
**Storage**: PostgreSQL 18 ; photo de la carte dans le stockage privé `prive/` derrière `StockageMedias` (SPEC 003)
**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL), Spring Modulith verify ; Vitest ; Playwright (E2E mobile 390 px ET desktop 1440 px) ; axe-core ; Lighthouse CI
**Target Platform**: Linux VPS ; V1 Docker Compose
**Project Type**: web — monorepo `api/` + `web/` (`admin`, `site`, `ui`)
**Performance Goals**: émission et aperçu < 3 s ; page de vérification LCP < 2,5 s en 4G lente ; API p95 < 200 ms
**Constraints**: FR/AR + RTL (propriétés logiques) ; WCAG 2.2 AA ; page publique sans cookie ni traceur ; données personnelles minimisées (constitution III, VII)
**Scale/Scope**: quelques centaines de membres au plus ; une carte par membre et par année scolaire ; 2 écrans backoffice (BO Cartes, Carte d'un membre) + 1 page publique bilingue

## Constitution Check

*Gate : avant recherche — passé. Après conception — passé (voir ci-dessous).*

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue à égalité | Page publique et textes du backoffice en FR et AR (`site` i18n, `admin` Transloco) ; PDF de la carte en français (choix V1, cohérent SPEC 015) | ✅ (PDF : exception documentée) |
| II. Mobile et desktop à égalité | Maquettes *BO · Mobile · Carte* et *BO · PC · Cartes* ; E2E dans les deux formats ; pas de défilement horizontal 360–1920 px | ✅ |
| III. Sobre en données | Page publique sans JavaScript requis, photo redimensionnée (Thumbnailator) ; aucun traceur | ✅ |
| IV. Accessible | QR code accompagné d'un lien texte ; statut lisible sans couleur seule | ✅ |
| V. Rien d'inventé | Format de numéro de carte et date de fin d'exercice marqués [À CONFIRMER] | ✅ |
| VI. Le bureau garde la main | Émission et révocation manuelles ; aucune révocation automatique | ✅ |
| VII. Sécurité par défaut | Rôles 403 pour Éditeur ; jeton 256 bits ; route publique limitée en débit ; photo jamais sous URL publique ; `no-store` | ✅ |
| VIII. Simple à exploiter | Aucun service ajouté ; PDF et QR générés dans l'API | ✅ |
| IX. Testé avant d'être livré | Chaque scénario d'acceptation → test (JUnit, Vitest, Playwright) | ✅ |
| X. Fidèle aux maquettes | Lecture de l'artifact de maquette avant chaque écran ; planches absentes de `docs/design/` à signaler | ⚠️ à vérifier à l'implémentation |

**Dépendances** (CLAUDE.md : ajout justifié dans ce plan) : **ZXing core** (génération de QR, standard, Apache-2.0) ; pas de dépendance front ajoutée (le QR est rendu côté serveur en SVG).

## Décisions de conception

1. **Une table au lieu de deux** : l'entrée prévoyait `carte_membre` et `carte_verification`. Une carte a exactement un jeton : une seule table `membership_card` suffit. Écart documenté.
2. **Photo rattachée à la carte** (et non au membre) : SPEC 014 ne prévoit pas de photo du membre. La photo est fournie à l'émission, stockée en privé, et servie uniquement par la route publique à jeton. Hypothèse à valider.
3. **Expiration calculée** : `school_year` (entier de début, glossaire) ; une carte est « expirée » quand son exercice est révolu. Pas de colonne d'expiration stockée.
4. **Jeton** : 32 octets `SecureRandom`, encodés base64url (43 caractères), unique en base ; le QR code ne contient que l'URL `https://<domaine>/fr/verifier/<jeton>` (ou `ar`), jamais l'identifiant interne ni le numéro de membre.
5. **Unicité** : index unique partiel `(member_id, school_year) WHERE status = 'VALID'` : une seule carte valide par membre et par exercice ; la réémission révoque l'ancienne dans la même transaction.
6. **Route publique** : `GET /api/public/cartes/{jeton}` (statut JSON) et `GET /api/public/cartes/{jeton}/photo` ; Bucket4j par IP (même principe que SPEC 009) ; réponse identique pour « inconnue » et « jeton mal formé » (pas d'énumération).
7. **Module** : paquet `cards` (ADR-0008, nom anglais), dépend de `members` (SPEC 014) et de `media` (SPEC 003) par leurs interfaces publiques ; aucun accès direct à `member` depuis le module `publicsite`.
8. **Glossaire** : ajouter « Carte de membre → `MembershipCard`, table `membership_card` » dans `docs/glossary.md` avant tout code (CLAUDE.md).

## Project Structure

### Documentation (this feature)

```text
specs/021-cartes-membre/
├── plan.md              # ce fichier
├── research.md          # décisions et alternatives
├── data-model.md        # table membership_card, règles, transitions
├── quickstart.md        # validation de bout en bout
├── contracts/
│   └── cards-api.md     # endpoints admin et publics
├── checklists/
│   └── requirements.md
└── tasks.md             # produit par /speckit-tasks
```

### Source Code (repository root)

```text
api/src/main/java/.../cards/
├── api/                  # interface publique : CardIssuance, CardVerification
├── internal/             # MembershipCard, repository, service, QR, PDF, controllers
api/src/main/resources/
├── db/migration/V0NN__membership_cards.sql   # NN = prochain numéro libre au moment de l'implémentation
├── templates/cards/      # Thymeleaf : recto-verso (FR)
web/projects/admin/src/app/pages/cards/       # liste, émission, aperçu, révocation (mobile et PC)
web/projects/site/src/app/pages/verify-card/  # page publique bilingue
web/e2e/cards.spec.ts
```

**Structure Decision**: monorepo existant ; un module `cards` dans l'API, des écrans dans `admin` et `site`. Pas de nouveau projet.

## Complexity Tracking

Aucune violation de la constitution. Une dépendance ajoutée (ZXing) et une table unique : pas de complexité à justifier.
