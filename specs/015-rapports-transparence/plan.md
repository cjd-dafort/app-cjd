# Implementation Plan: Rapports, subventions et transparence

**Branch**: `015-rapports-transparence` | **Date**: 2026-12-11 | **Spec**: `specs/015-rapports-transparence/spec.md`
**Input**: spec (avec *Clarifications* du 2026-12-11) + §2 de la spec technique + `docs/specs-input/015-rapports-transparence/plan-input.md` + ADR-0001, ADR-0007, ADR-0008

## Summary

Nouveau module `reports`, en lecture seule sur la caisse et les cotisations à travers deux interfaces publiques nouvelles (`cashbook.api.CashFigures`, `members.api.DueFigures`). Il calcule le bilan d'exercice (totaux, catégories, mois, soldes par compte), gère les subventions et leur convention privée, rattache des opérations à une subvention ou à une action sans toucher aux opérations (table à part), produit le rapport bailleur et l'état des cotisations, en CSV et en pages d'impression. La synthèse publique, une par exercice, suit le cycle brouillon / publié : « Publier » fige une copie agrégée sans aucun nom de personne. Le site affiche la plus récente publiée (section de la page d'accueil et page imprimable `/:lang/transparence`). Écrans `/reports` du backoffice, mobile et desktop, d'après BO-Mobile-Rapports et BO-PC-Rapports ; section du site d'après Site-Transparence et Site-Transparence-Desktop.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22 (`admin`, `site` SSR, `ui`)
**Primary Dependencies**: Spring Data JPA, Spring JDBC (`JdbcClient`), Flyway, Spring Modulith, Spring Security, Transloco (existants). **Aucune dépendance nouvelle** : ni bibliothèque PDF (impression navigateur, clarification du 2026-12-11), ni bibliothèque de graphiques (SVG calculé, R-11).
**Storage**: PostgreSQL : `grant_funding`, `transaction_allocation`, `transaction_allocation_history`, `transparency_report` (`draft` / `published` en `jsonb`) ; code système `DONATION` sur la catégorie « Don » et index de rapport (`V015__reports.sql`) ; conventions sous `private/agreements/` via `media.api.PrivateDocuments`
**Testing**: JUnit 5 + Testcontainers (règle de comptage, propriété sur 500 opérations aléatoires, rattachement sans modification, synthèse figée, confidentialité de l'API publique, 401/403) ; Vitest (composants `ui`, pages, services, axe) ; Playwright mobile 390 px ET desktop 1440 px ; test de rendu serveur du site (section absente / présente)
**Target Platform**: backoffice PWA (téléphone et ordinateur) ; site public SSR
**Project Type**: web (monorepo `api/` + `web/`)
**Performance Goals**: bilan de 500 opérations en < 3 s (SC-001, en pratique quelques ms par `GROUP BY`) ; publication en < 3 min au téléphone (SC-002) ; page d'accueil < 1 Mo, la section n'ajoute que du HTML et du SVG en ligne
**Constraints**: entiers MRU (`long`) ; aucune donnée nominative publique (FR-010) ; `/api/public/transparency` `max-age=60` ; code en anglais (ADR-0008) ; propriétés CSS logiques ; chiffres occidentaux en arabe
**Scale/Scope**: quelques centaines d'opérations par exercice, quelques subventions par an, une synthèse par exercice

## Constitution Check

| Principe | Statut |
|---|---|
| Spec d'abord | OK : FR-001 à FR-016, US1 à US6. Éléments de maquette écartés ou adaptés listés en R-14 (Excel = CSV, PDF = impression, donateurs particuliers non nommés) |
| I. Bilingue | OK : section, page et libellés du site dans `fr.json` / `ar.json` ; contenus de la synthèse en paires FR / AR ; section masquée dans une langue incomplète (US6.8) ; backoffice en français |
| II. Mobile et desktop | **Écart déclaré** (voir *Complexity Tracking*) : planches mobile ET desktop lues dans l'artifact distant le 2026-12-11 pour les deux écrans maquettés (Rapports, section Transparence) ; 7 écrans n'ont pas de planche (formulaire de subvention, rapport bailleur, état des cotisations, éditeur de synthèse, champ de rattachement, impressions du bilan et du rapport bailleur) : composés à partir des motifs des planches existantes (R-13), livrés et testés dans les deux formats ; tableau des soldes en cartes au téléphone (pas de défilement horizontal) ; E2E 390 et 1440 px |
| III. Sobre | OK : graphiques en SVG rendu côté serveur, aucune dépendance ; la section ne charge aucune image hors logos des bailleurs (médias existants, formats optimisés SPEC 003) |
| IV. Accessible | Graphiques `role="img"` + titre + description + données en texte ; info-bulles au clavier ; contrastes de la maquette ; axe sur les nouveaux composants `ui` |
| V. Rien d'inventé | Intitulés et textes arabes vides, signalés `[À CONFIRMER]` ; la publication en arabe attend leur saisie ; nombre de dons calculé, jamais saisi ; aucune donnée insérée par migration hors code système `DONATION` |
| VI. Le bureau garde la main | Le site ne change qu'au clic sur « Publier » ; copie figée ; chaque action tracée (`ActivityPerformed`, historique des rattachements) |
| VII. Sécurité | Rôles au niveau URL (`ReportsAuthorizations`) + contrôles de service ; publication ADMIN seulement ; CSRF ; convention privée `no-store`, `nosniff`, type vérifié par signature ; API publique limitée à la copie figée ; jeton d'aperçu existant |
| IX. Testé | Chaque scénario d'acceptation → test ; 401/403 sur chaque route `/api/admin/**` nouvelle |
| Code en anglais | OK : termes ajoutés à `docs/glossary.md` avant de coder (R-01) |
| Migrations immuables | OK : nouvelle `V015__reports.sql` ; `V013*` non modifiées (la contrainte `system_code` est remplacée par `ALTER TABLE` dans `V015`) |
| Composants réutilisables | Barres proportionnelles par catégorie (BO ×2 et site), barre de progression (subventions BO mobile et desktop), graphique mensuel (BO mobile et desktop), carte chiffrée (BO ×4, rapport bailleur), barre empilée des ressources (site mobile et desktop) → composants `ui` : `ui-share-bars`, `ui-progress-bar`, `ui-month-bars`, `ui-stat-tile`, `ui-stacked-bar` ; `ui-amount`, `ui-status-pill`, `ui-segmented-tabs` existants réutilisés |
| X. Fidélité | Palette, typographies et libellés des quatre planches ; écrans comparés à l'artifact distant à la livraison |

Re-vérification après la phase 1 : aucune violation non justifiée (voir *Complexity Tracking*).

## Écarts tranchés

- `plan-input.md` écrit les identifiants en français (`rapports`, `subvention`, `rattachement_operation`, `synthese_publique`, `/publier`, `/api/public/transparence`) : ADR-0008 l'emporte (R-01). Table `grant_funding` (le mot `grant` est réservé en SQL).
- `plan-input.md` prévoit des requêtes `GROUP BY` du module `rapports` : elles vivent dans `cashbook` (propriétaire des tables) derrière `CashFigures`, pour respecter les frontières Modulith (R-02).
- `plan-input.md` prévoit des « tableaux défilants horizontalement sur mobile » : contraire à la constitution II (aucun défilement horizontal) et à la maquette mobile, qui n'a pas de tableau ; cartes empilées au téléphone.
- Navigation : l'entrée « Rapports » existe déjà (`navigation.ts`, `delivered: false`, rôles ADMIN) ; elle passe `delivered: true`, rôles ADMIN + TREASURER (FR-001, onglet 4 du trésorier).
- Site : `TransparencyService.published` (stub de la SPEC 008) est remplacé par la lecture de l'API ; `TransparencyPresence` (SPEC 008) reçoit son implémentation dans `reports`.

## Project Structure

### Documentation

```text
specs/015-rapports-transparence/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md
├── contracts/reports-api.yaml
├── checklists/requirements.md
└── tasks.md                      # /speckit-tasks
```

### Source Code

```text
api/src/main/java/mr/cjd/site/
├── reports/
│   ├── package-info.java                 # module ; dépend de cashbook::api, members::api, content::api, team::api,
│   │                                     # media::api, auth::api, publicsite, common
│   ├── domain/  Grant, GrantStatus, GrantFigures, Allocation, AllocationHistory, TransparencyReport,
│   │            TransparencyDraft, TransparencySnapshot, ExpenseGroup, Shares (plus fort reste),
│   │            GrantService, AllocationService, AnnualReportService, TransparencyService, ReportErrors
│   ├── infra/   GrantRepository, AllocationRepository, AllocationHistoryRepository, TransparencyReportRepository,
│   │            ReportsAuthorizations, ReportCsv, TransparencyPresenceImpl
│   └── web/     ReportController, GrantController, AllocationController, TransparencyAdminController,
│                PublicTransparencyController, dto/*
├── cashbook/api/CashFigures.java          # + implémentation cashbook/infra/CashFiguresQueries
├── members/api/DueFigures.java            # + implémentation déléguant à DueService.overview
└── content/api/ActionDirectory.java       # id, titre FR, année ; + implémentation
api/src/main/resources/db/migration/V015__reports.sql
api/src/test/java/mr/cjd/site/reports/     # Authorization, AnnualReport(+Property), Grant, Allocation, GrantReport,
                                           # DuesSummary, Exports(+journal), Transparency(Publish/Freeze/Preview),
                                           # PublicTransparency(+Privacy), Sitemap
web/projects/ui/src/lib/  share-bars/, progress-bar/, month-bars/, stat-tile/, stacked-bar/   # + public-api.ts
web/projects/admin/src/app/
├── layout/navigation.ts                   # « Rapports » livrée, ADMIN + TREASURER
├── pages/reports/  reports-page (exercice, chiffres, graphique, catégories, subventions, transparence, exports),
│                   grant-form, grant-report, dues-summary, transparency-editor, print/annual-print, print/grant-print,
│                   reports.service, reports.models
└── pages/cash/transaction-detail          # + champ « Subvention / Action » (allocation-field)
web/projects/site/src/app/
├── transparency/  transparency.service (API), transparency.resolver, transparency-section, transparency-page
├── app.routes.ts                          # + ':lang/transparence'
└── i18n/fr.json, ar.json                  # + clés transparency.*
web/e2e/reports.spec.ts, web/e2e/transparency.spec.ts   # mobile 390 px et desktop 1440 px
scripts/seed-demo.mjs                      # + subventions, rattachements, synthèse publiée (SPEC 020, T006)
docs/glossary.md                           # + Grant, funder, Allocation, TransparencyReport, ExpenseGroup, agreement
```

**Structure Decision** : un module `reports` propriétaire des subventions, des rattachements et de la synthèse ; les chiffres de la caisse et des cotisations sont calculés par leurs propriétaires et exposés par des interfaces nommées. Le site garde son découpage (section de la page d'accueil + page dédiée), branché sur l'API publique.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Deux interfaces publiques nouvelles (`CashFigures`, `DueFigures`) et une troisième (`ActionDirectory`) | Lire les agrégats sans dépendre des internes d'autres modules (ADR-0001) | Des requêtes SQL de `reports` sur `cash_transaction` dupliqueraient la règle d'annulation et contourneraient Modulith |
| `ALTER TABLE cash_category` dans `V015` | Repérer la catégorie « Don » de façon stable (R-08) | Repérer « Don » par son nom casse dès un renommage ; modifier `V013` est interdit |
| Écrans livrés sans planche (constitution II, règle « deux maquettes par écran ») : formulaire de subvention, rapport bailleur, état des cotisations, éditeur de synthèse, champ de rattachement, pages d'impression du bilan et du rapport bailleur | La maquette ne les dessine pas, mais les US2 à US6 en ont besoin. Ils sont composés uniquement de motifs des planches existantes (formulaires de BO-*-Operation, cartes et listes de BO-*-Rapports, journal de BO-*-Caisse) et des composants `ui`, livrés et testés à 390 et 1440 px (R-13). Écart déclaré par le porteur de projet le 2026-12-11 ; validation du bureau `[À CONFIRMER]` à la relecture de la livraison (T065), avec captures mobile et desktop de chaque écran | Attendre de nouvelles planches bloquerait les US2 à US6 ; ne livrer que les deux écrans maquettés ne remplirait pas la spec (subventions, rapport bailleur, publication) |
| Copie figée complète en `jsonb` | FR-008 : la synthèse publiée ne bouge pas quand les opérations ou catégories changent | Recalculer à la lecture ferait changer le site sans « Publier » (constitution VI) |
