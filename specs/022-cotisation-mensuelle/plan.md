# Implementation Plan: Cotisation mensuelle

**Branch**: `022-cotisation-mensuelle` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)
**Input**: `specs/022-cotisation-mensuelle/spec.md` ; §2 de la spec technique ; plan relu et accepté par l'utilisateur le 2026-12-19

## Summary

Compléter la cotisation mensuelle livrée par la SPEC 014 : barème par catégorie, encaissement de mois choisis, reçu PDF numéroté, langue et exemption du membre, dû à partir de l'adhésion, relance en français ou en arabe. Approche : étendre le module `members` ; calculer le montant d'un mois à la lecture, sauf s'il a été **figé** ; imputer chaque paiement à des mois ; confier la numérotation des reçus à `cashbook`.

## Technical Context

**Language/Version**: Java 25 (API) ; TypeScript 6, Angular 22 (front)
**Primary Dependencies**: déjà présentes : Spring Boot 4.1, Spring Modulith, Flyway, PDFBox ; Angular, Angular CDK, Tailwind CSS 4. **Aucune dépendance ajoutée.**
**Storage**: PostgreSQL 18, migration `V022__monthly_due_amounts.sql` ; le PDF du reçu est régénéré à la demande, jamais stocké
**Testing**: JUnit 5, AssertJ, Testcontainers, Modulith `verify` ; Vitest, axe-core ; Playwright 390 px et 1440 px, balayage 360 à 1920 px
**Target Platform**: VPS Linux, Docker Compose, une instance d'API
**Project Type**: web — monorepo `api/` + `web/` (`admin`, `ui`) ; le site public n'est pas touché
**Performance Goals**: suivi de 200 membres chargé et filtré en moins d'une seconde sur mobile (SC-004 de la 014) ; API p95 < 200 ms hors PDF
**Constraints**: migration compatible avec l'API N-1 et transactionnelle ; aucune donnée personnelle dans les journaux ; backoffice en français ; WCAG 2.2 AA
**Scale/Scope**: quelques centaines de membres × 12 mois ; 2 pages nouvelles (Encaisser, Barème), 3 écrans modifiés (Cotisations, formulaire, fiche)

## Constitution Check

*Gate avant recherche : passé. Réévalué après conception : passé, sans dérogation.*

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue à égalité | Aucun texte public. Messages WhatsApp en FR et AR ; textes arabes `[À CONFIRMER]` par le bureau | ✅ |
| II. Mobile et desktop à égalité | Planches `BO-Mobile-*` et `BO-PC-*` pour les 3 écrans ; E2E dans les deux formats ; 360 à 1920 px | ✅ |
| III. Sobre en données | Site public non touché ; aucune dépendance front | ✅ |
| IV. Accessible | État d'un mois en texte, jamais par la couleur seule ; sélection au clavier ; erreurs annoncées ; axe sur le composant | ✅ |
| V. Rien d'inventé | Montant absent = repère `[À CONFIRMER]` ; aucun montant inséré par la migration hors reprise | ✅ |
| VI. Le bureau garde la main | Aucun envoi automatique ; toute modification au journal (FR-011) | ✅ |
| VII. Sécurité par défaut | ADMIN et TREASURER ; barème, correction et annulation ADMIN ; tests 401 et 403 par route ; reçu `no-store` | ✅ |
| VIII. Simple à exploiter | Aucun service ajouté ; reprise faite par Flyway | ✅ |
| IX. Testé avant d'être livré | Un test par scénario d'acceptation (tasks.md) | ✅ |
| X. Fidèle aux maquettes | Planches relues dans l'artifact distant avant chaque écran ; `verification-maquette` avant la PR | ✅ |

## Décisions de conception

Détail et alternatives : [research.md](research.md). Schéma : [data-model.md](data-model.md). Routes : [contracts/dues-api.md](contracts/dues-api.md).

1. **Montant d'un mois** (R-01) : ligne `due_month` si elle existe, sinon mensualité particulière, sinon montant de la catégorie, sinon inconnu.
2. **Figer avant de changer** (R-02) : tout changement de barème, catégorie, mensualité particulière ou exemption fige d'abord les mois échus des membres concernés, avec l'ancien délai de paiement.
3. **Corriger une erreur** (R-03) : change le montant de la catégorie et des mois figés issus du barème sans paiement actif. Aperçu obligatoire à l'écran, confirmation avec motif.
4. **Imputation explicite** (R-04) : `due_payment_month` remplace l'imputation implicite depuis septembre. La part non imputée est calculée, jamais stockée, et comptée dans le suivi dès que les montants sont connus.
5. **Concurrence** (R-05) : verrou sur la cotisation du membre, et `expectedDue` envoyé par l'écran ; écart = 409 `DUES_CHANGED`.
6. **Exemption** (R-06) : surcouche portée par le membre, à partir de l'exercice de la pose ; les vrais montants restent figés en dessous. Retrait ordinaire, ou annulation d'une erreur pendant le même exercice.
7. **Reçu** (R-07, R-08) : numéro attribué par `cashbook` dans la transaction du paiement ; PDF rendu en Java2D puis assemblé par PDFBox. `CardText` et `CardFonts` passent dans `common` sous les noms `PrintText` et `PrintFonts`.
8. **Messages** (R-09) : `DueMessages` côté serveur, FR et AR ; partage natif du PDF au téléphone, téléchargement puis WhatsApp sur ordinateur.
9. **Compatibilité N-1** (R-10) : `due_scale.amount` et `due.custom_amount = 0` restent lisibles par l'ancienne API ; retrait dans une migration ultérieure. `V022_1` efface les motifs des membres anonymisés et laisse l'API N-1 supprimer une cotisation qui a des mois figés. Après un retour à l'API N-1 puis une nouvelle mise à jour, repasser l'effacement de `exempt_reason`, `custom_reason` et `due_payment.note` pour les membres anonymisés entre-temps.
10. **Écrans** (R-11) : routes `/dues/pay` et `/dues/scale` ; les boîtes `payment-dialog` et `scale-dialog` sont supprimées.
11. **Membres sans catégorie** (accepté par l'utilisateur) : statut « Montant à confirmer », carte SPEC 021 indisponible ; l'écran Cotisations affiche leur nombre avec un lien vers le registre.

## Project Structure

### Documentation (this feature)

```text
specs/022-cotisation-mensuelle/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md
├── contracts/dues-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
api/src/main/
├── java/mr/cjd/site/
│   ├── common/            # PrintText, PrintFonts (déplacés de cards/infra)
│   ├── cards/infra/       # imports adaptés, rendu inchangé
│   ├── cashbook/
│   │   ├── api/           # IncomeReceiptNumbers
│   │   └── domain/        # implémentation, compteur par exercice
│   └── members/
│       ├── domain/        # DueService réduit au suivi ; DueCalculator (pur), DueScaleService, DuePaymentService,
│       │                  # DueMonth, DuePaymentMonth, DueReceipt, DueMessages, AmountInWords, MonthState + NOT_OWED
│       ├── infra/         # repositories, DueReceiptPdf
│       └── web/           # DueController, DueScaleController, DueReceiptController, dto/
└── resources/db/
    ├── migration/V022__monthly_due_amounts.sql
    └── demo/V022_1__monthly_due_amounts.sql

api/src/test/java/mr/cjd/site/
├── members/               # calcul, barème, correction, encaissement, concurrence, reçu, exemption, messages, droits
├── cashbook/              # numérotation
└── migration/MigrationV022Tests.java

web/projects/
├── ui/src/lib/            # month-picker (nouveau) ; month-cell + état « Non concerné »
└── admin/src/app/pages/
    ├── dues/              # payment-page, payment-receipt, scale-page, scale-correction-dialog ; dues-page modifié
    └── members/           # langue, exemption, reçus

web/e2e/                   # dues.spec.ts étendu, dues-payment.spec.ts, dues-scale.spec.ts
```

**Structure Decision**: extension de `members`, propriétaire des cotisations ; seule la numérotation vit dans `cashbook`, car les reçus de don (SPEC 013, US7) partageront la série. `DueService` (plus de 600 lignes) est découpé, car toutes ses parties changent.

## Ordre de réalisation

1. Glossaire, migration et reprise, `DueCalculator`.
2. US3 : barème et correction.
3. US4 : langue, exemption, catégorie, adhésion.
4. US2 : encaissement, reçu, messages.
5. US1 : suivi et export ; US5 : relance.
6. Tableau de bord, rapports, cartes (FR-012), E2E, revues, `verification-maquette`.

Dès l'étape 1, les services existants écrivent les nouvelles tables (quatre montants identiques, parts réparties), pour que chaque étape reste verte. Le calcul précède tout le reste : US1 reste affichable à chaque étape grâce au contrat de suivi.

## Risques

- **Reprise** : une erreur fausserait l'encaissé. Test de migration sur des cas mixtes (partiel, excédent, annulé, exempté, exercice sans barème, arrivée en cours d'année).
- **Cartes SPEC 021** : moins de membres éligibles tant que les catégories manquent ; l'avertissement de l'écran Cotisations le signale.
- **Backoffice en cache (PWA)** : une ancienne page envoie un encaissement sans mois ; l'API répond 400 avec l'invitation à recharger la page.

## Complexity Tracking

Aucune dérogation à justifier.
