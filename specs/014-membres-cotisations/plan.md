# Implementation Plan: Membres et cotisations

**Branch**: `014-membres-cotisations` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)
**Input**: `specs/014-membres-cotisations/spec.md` ; entrée technique `docs/specs-input/014-membres-cotisations/plan-input.md` et §2 de la spec technique

## Summary

Un module Spring Modulith `members` tient le registre des membres, le barème par exercice, les cotisations (montant dû par membre et par exercice, exception motivée) et les paiements. Chaque paiement crée, **dans la même transaction**, une recette de catégorie système `DUE` dans la caisse (SPEC 013) via une nouvelle interface publique `cashbook.api.DueIncomes` ; l'annulation passe par la contre-passation de la caisse. Le statut (« À jour », « Partiel », « À payer », « En retard ») est calculé à la lecture par une requête agrégée. La relance est un lien WhatsApp prérempli ; l'export CSV est journalisé. Le module expose `members.api.MemberDirectory` pour la SPEC 021 (cartes).

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (backoffice `admin`)
**Primary Dependencies**: Spring Boot 4.1 (Web MVC, Security, Data JPA, Validation), Spring Modulith, Flyway (déjà présents) ; extension PostgreSQL `unaccent` (fournie avec PostgreSQL, activée par migration). **Aucune dépendance ajoutée.**
**Storage**: PostgreSQL 18 : tables `member`, `due_scale`, `due`, `due_payment` (FK vers `cash_transaction`)
**Testing**: JUnit 5, AssertJ, Spring Boot Test, Testcontainers (PostgreSQL), test Modulith ; Vitest ; Playwright mobile 390 px ET desktop 1440 px ; axe-core ; Lighthouse « mobile 4G lente » et « desktop »
**Target Platform**: Linux VPS, Docker Compose (V1) ; backoffice PWA
**Project Type**: web — monorepo `api/` + `web/` (`admin`, `ui`)
**Performance Goals**: registre de 200 membres chargé et filtré < 1 s sur mobile (SC-004, filtre côté client) ; compteurs de l'écran Cotisations en une seule requête ; API p95 < 200 ms
**Constraints**: aucune donnée de membre dans `/api/public/**` ni dans les journaux (FR-007) ; aucun envoi WhatsApp automatique (FR-006) ; montants entiers en MRU ; identifiants en anglais (ADR-0008)
**Scale/Scope**: quelques centaines de membres ; 3 écrans backoffice (Membres, Fiche d'un membre, Cotisations) + réglage du barème, chacun en mobile et desktop

## Constitution Check

*Gate avant recherche : passé. Après conception : passé.*

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue à égalité | Module interne au backoffice (aucun texte sur le site public) ; libellés du backoffice en français comme les autres écrans ; message de relance en français (spec) | ✅ |
| II. Mobile et desktop à égalité | Maquettes « BO Cotisations » mobile et PC ; E2E dans les deux formats ; aucune barre horizontale 360–1920 px (FR-009) | ✅ |
| III. Sobre en données | Registre minimal (nom, téléphone, e-mail facultatif, date, statut, notes) ; anonymisation sur demande | ✅ |
| IV. Accessible | Statuts lisibles sans couleur seule (texte + pastille) ; zones tactiles 44 px | ✅ |
| V. Rien d'inventé | Montant de cotisation absent → repère `[MONTANT DE LA COTISATION À CONFIRMER]`, aucun « En retard » calculé | ✅ |
| VI. Le bureau garde la main | Relance manuelle, aucun envoi automatique ; excédent reporté seulement sur acceptation | ✅ |
| VII. Sécurité par défaut | ADMIN + TREASURER ; barème et annulation de paiement ADMIN ; Éditeur 403 ; aucune donnée membre publique ni journalisée | ✅ |
| VIII. Simple à exploiter | Aucun service ni dépendance ajoutés | ✅ |
| IX. Testé avant d'être livré | Chaque scénario d'acceptation → test ; contrôle automatisé SC-002 | ✅ |
| X. Fidèle aux maquettes | Lecture des planches dans l'artifact avant chaque écran ; à signaler si illisibles | ⚠️ à vérifier à l'implémentation |

## Décisions de conception

Détail et alternatives dans [research.md](research.md).

1. **Nommage** (glossaire) : module `members` ; `Member`, `DueScale` (barème), `Due` (cotisation), `DuePayment` ; routes `/api/admin/members`, `/api/admin/dues`. Remplace les noms français de l'entrée technique (ADR-0008).
2. **Couplage avec la caisse** : `cashbook` ne publie aujourd'hui aucun paquet `api`. On ajoute `cashbook.api.DueIncomes` (`record(...)`, `cancel(...)`), seule voie de création d'une recette de catégorie `DUE` ; la saisie manuelle de cette catégorie reste refusée (déjà en place, SPEC 013 US2.4).
3. **Annulation d'un paiement** : réservée à l'Administrateur, comme l'annulation d'une opération de caisse (SPEC 013) ; le Trésorier voit le bouton désactivé avec l'explication. Hypothèse cohérente avec la caisse, à lister dans le compte rendu.
4. **Statut calculé** : pas de colonne dénormalisée ; une requête agrégée par exercice donne dû, payé (paiements non annulés), reste et statut.
5. **Téléphone** : `PhoneNormalizer` est interne au module `settings` ; il est déplacé dans `common` pour être partagé (pas de dépendance `members → settings`).
6. **Recherche** : filtre côté client sur la liste complète (≤ quelques centaines) pour SC-004 ; colonne `search_key` normalisée (`unaccent`, minuscules) pour le tri, les doublons et une éventuelle recherche serveur.
7. **Anonymisation** : opération dédiée ; vide téléphone, e-mail, notes, remplace le nom ; paiements et recettes conservés.
8. **Journal** : événement `ActivityPerformed` avec un libellé sans téléphone ni e-mail (nom seulement dans le libellé du journal interne, jamais dans les journaux applicatifs).

## Project Structure

### Documentation (this feature)

```text
specs/014-membres-cotisations/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/members-api.md
├── checklists/requirements.md
└── tasks.md            # à régénérer par /speckit-tasks
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/
├── cashbook/api/DueIncomes.java            # nouvelle interface publique de la caisse
├── common/PhoneNormalizer.java             # déplacé depuis settings.domain
└── members/
    ├── package-info.java                   # dépend de cashbook::api, auth::api, common
    ├── api/MemberDirectory.java            # lecture pour la SPEC 021
    ├── domain/                             # Member, DueScale, Due, DuePayment, DueStatus, services
    ├── infra/                              # repositories, requête agrégée, CSV, autorisations
    └── web/                                # MemberController, DueController, dto/
api/src/main/resources/db/migration/V014__members_dues.sql
web/projects/admin/src/app/pages/members/   # registre, fiche
web/projects/admin/src/app/pages/dues/      # écran Cotisations, barème
web/e2e/members.spec.ts, web/e2e/dues.spec.ts
```

**Structure Decision**: monorepo existant ; module `members` sur le modèle de `cashbook` (`api/`, `domain/`, `infra/`, `web/`). Aucun nouveau projet.

## Complexity Tracking

Aucune violation de la constitution à justifier.
