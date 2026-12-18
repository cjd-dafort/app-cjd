# Implementation Plan: Visionneuse de justificatif

**Branch**: `013.2-justificatif` | **Date**: 2026-12-18 | **Spec**: `specs/013.2-justificatif/spec.md`
**Input**: spec (avec *Clarifications* du 2026-12-18) + `docs/specs-input/013.2-justificatif/plan-input.md` + code livré
par la SPEC 013 (`specs/013-caisse/`)

## Summary

Extension du module `cashbook` (aucun nouveau module). Côté API : le détail d'une opération expose la **série** de ses
justificatifs (l'actuel puis les versions remplacées, du plus récent au plus ancien) et la route de lecture accepte
`?download=1` pour servir en pièce jointe. Côté `admin` : un composant partagé `bo-receipt-viewer` (élément `<dialog>`
modal plein écran, fond sombre) remplace les liens « Ouvrir en grand », « Ouvrir le PDF » et « Pièce » qui ouvraient un
nouvel onglet ; il gère zoom, rotation, navigation « n sur N », téléchargement, erreurs, et affiche l'opération liée sur
ordinateur. Aucune migration : les données (`cash_receipt.replaced_from`) existent déjà.

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.1 ; TypeScript, Angular 22 (`admin`)
**Primary Dependencies**: existantes (Spring Web/Security, Angular CDK, Tailwind, Transloco). Une seule dépendance
nouvelle, **acceptée par le porteur le 2026-12-18** : `pdfjs-dist` 6.5.438 (Apache-2.0), chargée à la demande (chunk différé) pour lire un
PDF sur téléphone, zoom compris (voir research R-02). La lecture du PDF dans la visionneuse est obligatoire : pas de repli sur un autre onglet.
**Storage**: aucun changement (table `cash_receipt`, stockage privé SPEC 003)
**Testing**: JUnit + Testcontainers (série, droits 401/403, en-têtes) ; Vitest (visionneuse) ; Playwright mobile ET desktop
**Target Platform**: backoffice (PWA), 360 à 1920 px ; navigateurs récents
**Project Type**: web (api + web/admin)
**Performance Goals**: ouverture < 2 s en 4G lente (SC-001) ; chunk PDF chargé seulement à l'ouverture d'un PDF
**Constraints**: CSP `default-src 'self'`, `frame-ancestors 'none'` (infra/snippets.caddy) : aucun `<iframe>`/`<object>`,
aucun `blob:` ; compatibilité de pdf.js avec cette CSP à prouver (T012b, research R-02) ; le contenu n'est jamais mis en cache partagé (`private, no-store`)
**Scale/Scope**: 1 composant, 3 points d'appel (détail, panneau « À valider », saisie), 1 champ de DTO, 1 paramètre de route

## Constitution Check

*GATE: avant la recherche, re-vérifié après la conception.*

| Principe | Verdict |
|---|---|
| I. Bilingue à égalité | OK : libellés du backoffice en français (le backoffice n'a pas de dictionnaire AR, `conventions.md`) ; disposition RTL par propriétés logiques (R-05) |
| II. Mobile et desktop à égalité | OK : `BO-Mobile-Justificatif` et `BO-PC-Justificatif` lues (sources `docs/design/sources/`) ; E2E dans les deux formats ; aucun défilement horizontal 360-1920 px |
| III. Sobre en données | OK : aucune donnée nouvelle |
| IV. Accessible | OK : dialogue modal natif, focus piégé puis rendu, clavier, annonce « n sur N » |
| V. Rien d'inventé | OK : aucun contenu de démonstration copié |
| VI. Le bureau garde la main | OK : lecture seule |
| VII. Sécurité par défaut | OK : mêmes rôles, pas de cache, `nosniff`, pas de `blob:` ; CSP inchangée (R-03) |
| VIII. Simple à exploiter | OK : pas de migration, pas de service nouveau |
| IX. Testé | OK : un test par scénario (quickstart) |
| X. Fidèle aux maquettes | OK, écarts à soumettre via `verification-maquette` avant implémentation |

Seule exception : la dépendance `pdfjs-dist` (> 20 ko, `conventions.md`) est soumise à confirmation ; ce n'est pas une
violation de principe (justifiée en R-02).

Re-vérification après conception : inchangée.

## Project Structure

### Documentation (this feature)

```text
specs/013.2-justificatif/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/receipt-viewer-api.yaml
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
api/src/main/java/mr/cjd/site/cashbook/
├── infra/CashReceiptRepository.java        # + findByReplacedFrom(UUID)
├── domain/TransactionService.java          # + receiptSeriesOf(UUID) (actuel puis remplacés, récents d'abord)
└── web/
    ├── ReceiptController.java              # + paramètre download (Content-Disposition: attachment)
    ├── TransactionController.java          # détail : + receipts
    └── dto/TransactionDetail.java          # + List<ReceiptDto> receipts
api/src/test/java/mr/cjd/site/cashbook/     # série, 401/403, en-têtes, téléchargement

web/projects/admin/src/app/
├── shared/bo-receipt-viewer/               # composant partagé (ts, html, spec) + modèle d'éléments
└── pages/cash/
    ├── cash.models.ts / cash.service.ts    # + receipts, receiptAddress(id, {download})
    ├── transaction-detail.{ts,html}        # remplace « Ouvrir en grand / le PDF / Agrandir »
    ├── cash-page.{ts,html}                 # « Pièce » du panneau À valider ouvre la visionneuse
    └── transaction-form.{ts,html}          # vignette du justificatif joint ouvre la visionneuse
web/e2e/                                    # parcours mobile ET desktop
docs/glossary.md                            # + « Visionneuse » (ReceiptViewer)
```

**Structure Decision**: extension du module `cashbook` et d'un composant partagé dans `admin/shared` (comme
`bo-confirm-dialog`), pas dans `ui` : il dépend du contexte caisse (opération liée) et du backoffice seul.

## Complexity Tracking

Aucune violation à justifier.
