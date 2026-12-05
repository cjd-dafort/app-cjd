# Implementation Plan: Caisse : comptes et opérations

**Branch**: `013-caisse` | **Date**: 2026-12-02 | **Spec**: `specs/013-caisse/spec.md`
**Input**: spec (avec *Clarifications* du 2026-12-02) + §2 de la spec technique + `docs/specs-input/013-caisse/plan-input.md` + ADR-0007

## Summary

Nouveau module `cashbook` : comptes de trésorerie (espèces, Bankily, Masrvi, banque), recettes, dépenses et transferts en entiers MRU. Une dépense exige un justificatif privé et la validation d'un administrateur autre que son auteur ; recettes et transferts comptent dès leur enregistrement. Le solde est toujours calculé ; une opération validée est immuable (contrôle Java + déclencheur SQL) et se corrige par contre-passation. Le rôle Trésorier est introduit. Écrans `/cash` du backoffice (aperçu, saisie mobile avec photo, validation, journal filtrable et export CSV), mobile et desktop.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22 (`admin`, `ui`)
**Primary Dependencies**: Spring Data JPA, Flyway, Spring Modulith, Spring Security (existants). **Aucune dépendance nouvelle** (CSV écrit à la main, R-10).
**Storage**: PostgreSQL : `cash_account`, `cash_category`, `cash_transaction`, `cash_receipt` (`V013__cashbook.sql`) ; justificatifs sous `private/receipts/` via la nouvelle interface `media.api.PrivateDocuments` (R-06)
**Testing**: JUnit 5 + Testcontainers (règles, rôles, immuabilité SQL, concurrence, invariant de solde sur jeux aléatoires) ; Vitest (composants, services) ; Playwright mobile 390 px ET desktop 1440 px
**Target Platform**: backoffice PWA, téléphone et ordinateur
**Project Type**: web (monorepo `api/` + `web/`)
**Performance Goals**: saisie d'une dépense avec photo en moins de 2 minutes au téléphone (SC-001) ; photo réduite côté API, pas de compression côté navigateur
**Constraints**: entiers MRU (`long`, jamais `double`) ; rien sous `/api/public/**` (FR-013) ; justificatifs jamais servis par Caddy ni par `/media/` ; code en anglais (ADR-0008)
**Scale/Scope**: quelques dizaines d'opérations par mois

## Constitution Check

| Principe | Statut |
|---|---|
| Spec d'abord | OK : FR-001 à FR-016. Éléments de maquette hors spec écartés (seuil, clôture, contrôle des espèces, frais de transfert, don anonyme) : décision du 2026-12-02 |
| II. Mobile et desktop à égalité | OK : planches BO-Mobile-Caisse, BO-Mobile-Operation, BO-Mobile-Validation, BO-PC-Caisse, BO-PC-Operation et BO-PC-Validation lues **dans l'artifact distant** le 2026-12-04 (R-14) ; chaque écran livré dans les deux formats (pages entières sur ordinateur, FR-017) ; Vitest et axe à 390 et 1440 px, E2E dans les deux formats |
| I. Bilingue | Sans objet pour le backoffice (français) ; catégories en paires `name_fr` / `name_ar` pour la SPEC 015 |
| IV. Accessible | Champs étiquetés, zones tactiles ≥ 44 px, `role="radiogroup"` pour type et compte, focus sur la première erreur, axe sur les composants `ui` |
| V. Rien d'inventé | Catégories de dépenses reprises de la maquette (clarification du 2026-12-04, `V013_3`, noms arabes à relire par le bureau) ; aucune opération ni compte insérés par migration ; numéros Bankily/Masrvi lus dans les paramètres |
| VI. Tracé | Chaque action financière publie `ActivityPerformed` (FR-011) ; historique par opération |
| VII. Sécurité | Rôles au niveau URL (`CashBookAuthorizations`) + `@PreAuthorize` ; CSRF ; justificatifs privés, `no-store`, `nosniff` ; type réel vérifié par signature ; photos réencodées (EXIF/GPS retirés) |
| IX. Testé | Chaque scénario d'acceptation → test ; 401/403 sur chaque route |
| Code en anglais | OK : termes ajoutés au glossaire avant de coder |
| Migrations immuables | OK : nouvelle `V013__cashbook.sql`, puis `V013_1__cash_receipt_retention.sql` pour les corrections de revue (V013 déjà commitée, non modifiée) ; `out-of-order` activé (R-13) |
| Composants réutilisables | Montant MRU, pastille de statut et sélecteur à puces réutilisés sur plusieurs écrans → composants `ui` (`ui-amount`, `ui-status-pill`, `ui-choice-chips`, variante `segmented` pour le type d'opération des deux planches Operation) ; icônes `minus`, `warning`, `check` ajoutées à `ui-icon` ; `ui-badge` existant vérifié d'abord |
| X. Fidélité à la maquette | OK : écrans comparés à l'artifact distant le 2026-12-04, desktop (T064 à T070) et mobile (T077) ; écarts gardés listés en R-14 |

Re-vérification après la phase 1 : aucune violation non justifiée (voir *Complexity Tracking*).

## Écarts tranchés

- `plan-input.md` écrit les identifiants en français (`caisse`, `compte_tresorerie`, `/valider`, `TRESORIER`) : ADR-0008 l'emporte (R-01).
- Justificatif envoyé **avant** l'opération (`POST /receipts`), et non `POST /operations/{id}/justificatif` (R-05).
- `SecurityFilterChain` : pas de modification de `common.SecurityConfig`, une `SecurityCustomization` du module (motif déjà utilisé partout).
- Revues (2026-12-02) : corrections intégrées sans changer le périmètre : justificatif conservé quand il est remplacé et joint seulement par son envoyeur (V013_1, R-05), « Cotisation » non modifiable par l'API, limite Caddy de 17 Mo sur `/api/admin/cashbook/receipts`. Clarifications : refus par un administrateur autre que l'auteur ; solde total = comptes actifs.
- Performance (T061, constitution II, 2026-12-03/04), transverse au backoffice :
  - `ui` compilée depuis ses sources par l'application et ses tests (`projects/admin/tsconfig.app.json` et `tsconfig.spec.json`) ; le paquet construit en un seul fichier entraînait tout `ui`, `@angular/cdk/drag-drop` et `@angular/forms` dans le bundle initial (536 → 367 ko) ;
  - session (SPEC 001) interrogée sans bloquer le démarrage ; les gardes, le lien magique, la connexion et la demande de lien attendent ce même appel (cookie XSRF-TOKEN) ;
  - écrans de la caisse préchargés par `canMatch` (code seulement, le rôle reste vérifié par `roleGuard` et l'API) ; dialogues en `@defer` ; filtres du journal en listes natives ; lectures de comptes et catégories partagées tant qu'elles sont en cours ;
  - Lighthouse du backoffice mesuré comme en production (HTTP/2 + TLS + zstd, `web/e2e/serve-admin-dist.mjs`), médiane de 3 passages, caisse avec données ; `lighthouse` déclaré en dépendance de développement.
- Revues (2026-12-04) : version absente ou périmée testée sur valider, rejeter, annuler et modifier ; justificatif remplacé non réutilisable ; garde SQL du contenu d'un justificatif (V013_2) ; focus rendu au téléphone quand la saisie ou le détail remplace le journal.
- Maquettes desktop lues dans l'artifact distant (clarifications du 2026-12-04) :
  - pages entières sur ordinateur pour la saisie et le détail (FR-017), au lieu du panneau latéral à côté du journal ;
  - panneau « À valider » à côté du journal (FR-018), 5 dépenses au plus, « Voir les N dépenses » vers le journal filtré ; il remplace sur ordinateur le bandeau du téléphone ;
  - pied du journal « Solde du mois » / « Solde de la période » et export « CSV, Excel » (FR-019 ; un seul fichier CSV, lisible par Excel) ;
  - champs `canDecide` et `receiptId` dans la liste des opérations (calculés par le serveur ; « Pièce » ouvre le justificatif lu avec la session) ;
  - catégories de dépenses de la maquette créées par `V013_3` (noms arabes à relire par le bureau) ; le script de démonstration n'en crée pas.
- L'interface publique « enregistrer une recette de cotisation » pour la SPEC 014 n'est pas créée ici (pas d'exigence en 013) ; la catégorie système `DUE` est prête.

## Project Structure

### Documentation

```text
specs/013-caisse/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md
├── contracts/cashbook-api.yaml
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
api/src/main/java/mr/cjd/site/
├── cashbook/
│   ├── package-info.java                     # module Modulith ; dépend de auth::api, settings::api, media::api, common
│   ├── domain/  CashAccount, AccountType, CashCategory, CategoryDirection, CashTransaction, TransactionType,
│   │            TransactionStatus, CashReceipt, FiscalYear, Warning, CashBookService, TransactionRules, Balances
│   ├── infra/   *Repository, TransactionQueries (journal, soldes), CashBookAuthorizations, ReceiptCleanup (@Scheduled)
│   └── web/     AccountController, CategoryController, ReceiptController, TransactionController, dto/*
├── media/api/PrivateDocuments.java, StoredDocument.java   # + implémentation dans media/infra
├── settings/api/SettingsApi.java                         # + donationNumber(type)
├── auth/domain/Role.java                                 # + TREASURER
└── common/CsvWriter.java                                 # extrait de MessageCsvWriter
api/src/main/resources/db/migration/V013__cashbook.sql
api/src/main/resources/application.yml                    # spring.flyway.out-of-order: true
api/src/test/java/mr/cjd/site/cashbook/                   # Authorization, Account, Transaction, Validation, Transfer,
                                                          # Journal/Export, Cancel, Immutability, BalanceProperty, Concurrency, Receipt
web/projects/admin/src/app/
├── auth/auth.models.ts, role.guard.ts                    # TREASURER
├── layout/navigation.ts                                  # entrée « Caisse » livrée, rôles ADMIN + TREASURER
├── pages/settings/users/                                 # inviter / changer le rôle « Trésorier »
└── pages/cash/  cash-page (aperçu + journal), transaction-form, transaction-detail (détail + validation),
                 accounts-dialog, categories-dialog, cash.service, cash.models
web/projects/ui/src/lib/  amount/, status-pill/, choice-chips/   # + public-api.ts
web/e2e/cash.spec.ts                                      # mobile 390 px et desktop 1440 px
```

**Structure Decision** : un module `cashbook` isolé, consommé plus tard par `members` (SPEC 014) et `reports` (SPEC 015). Le traitement des justificatifs reste dans `media` (une seule implémentation de la vérification des fichiers et de l'EXIF).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Déclencheur SQL en plus du contrôle Java | Immuabilité même par accès direct à la base (SC-004, ADR-0007) | Un contrôle Java seul ne protège pas d'une requête SQL directe |
| `spring.flyway.out-of-order: true` | V013 livrée avant V011 (ordre des specs) | Renuméroter casserait la convention « une migration par spec » |
| Nouvelle interface `media.api.PrivateDocuments` | Réutiliser la vérification de type et le traitement EXIF de la SPEC 003 sans importer les internes de `media` | Recopier `FileCheck`/`OrientationExif` dans `cashbook` dupliquerait du code sensible |
