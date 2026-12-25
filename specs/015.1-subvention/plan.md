# Implementation Plan: Créer et suivre une subvention

**Branch**: `015.1-subvention` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Summary

Étendre le module `reports` de la SPEC 015 : objet arabe et statut « Accordée » sur la subvention, rattachement de
plusieurs opérations en une transaction, rapport en vrai PDF et vrai Excel. Au backoffice, le formulaire et le rapport
existants sont refaits d'après les quatre planches ; la liste de choix « Rattacher » s'ouvre depuis la fiche.

## Technical Context

- **Langages** : Java 25 / Spring Boot 4.1 ; Angular 22 (`admin`, `ui`). **Base** : PostgreSQL 18.
- **Dépendances** : aucune nouvelle. PDFBox et Java2D (`PrintText`, `PrintFonts`), fastexcel : déjà utilisés par les SPEC 021, 022 et 014.1.
- **Migration** : `V022_5__grant_arabic_title_and_start.sql`, deux colonnes ajoutées, compatible N-1 (R-01).
- **Tests** : JUnit/Testcontainers, Vitest + axe, Playwright 390 et 1440 px, balayage 360–1920 px.
- **Performance** : rapport de 200 opérations en moins de 5 s (SC-004) ; liste de choix limitée à 100 lignes affichées.
- **Contraintes** : montants entiers MRU ; réponses `no-store` ; frontières Spring Modulith vérifiées par `ModulesTests`.

## Constitution Check

Contrôle avant recherche, refait après conception : aucun blocage.

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue | Aucun écran public touché ; objet arabe en `lang="ar" dir="rtl"`, propriétés logiques | ✅ |
| II. Mobile et desktop | Quatre planches ; E2E dans les deux formats. « Rattacher » n'a pas de planche | ⚠️ justifié plus bas |
| III. Sobre | Aucune dépendance front | ✅ |
| IV. Accessible | Erreurs liées aux champs, focus géré dans la boîte de choix, axe ; PDF en image (R-05) | ⚠️ justifié plus bas |
| V. Rien d'inventé | Objet arabe absent : `[À CONFIRMER]` ; aucun exemple des planches recopié | ✅ |
| VI. Tracé | Saisie, statut, chaque rattachement et chaque export au journal | ✅ |
| VII. Sécurité | ADMIN et TREASURER ; 401 et 403 testés sur chaque route ; ni bénéficiaire ni auteur dans le rapport | ✅ |
| IX. Testé | Un test par scénario | ✅ |
| X. Fidèle aux maquettes | Planches lues (version 1798206262-a1f1) ; jetons et composants existants | ✅ |

## Project Structure

### Documentation

```text
specs/015.1-subvention/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/grants-api.md
└── tasks.md            # /speckit-tasks
```

### Source Code

```text
api/src/main/resources/db/migration/V022_5__grant_arabic_title_and_start.sql
api/src/main/java/mr/cjd/site/
├── reports/domain/     Grant, GrantStatus, GrantService, GrantFigures, GrantReport(Service), AllocationService  (étendus)
│                       GrantAllocationService                                       (nouveau : choix et lot)
├── reports/infra/      GrantReportPdf, GrantReportWorkbook                          (nouveaux) ; ReportCsv (retrait)
├── reports/web/        GrantController, dto/*                                       (étendus)
├── cashbook/api|infra/ CashFigures : opérations rattachables, type du justificatif  (étendus)
├── team/api/           TeamApi.partnerLogo                                          (étendu)
└── media/api/          MediaApi.printImage                                          (étendu)
web/projects/admin/src/app/pages/reports/
├── grant-form.{ts,html,spec.ts}          # refait d'après la planche
├── grant-page.{ts,html,spec.ts}          # remplace grant-report.*
├── grant-allocate-dialog.{ts,html,spec.ts}
├── reports.models.ts, reports.service.ts, reports-page.html
└── print/grant-print.*                   # retiré (R-04)
web/e2e/grants.spec.ts                    # et reports.spec.ts adapté
docs/glossary.md
```

**Structure Decision** : extension du module `reports` ; aucun nouveau module. `reports` dépend en plus de
`settings::api` (nom et logo du club sur le PDF), sans cycle.

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| « Rattacher » sans planche (II) | L'entrée laisse la question ouverte ; la planche montre le bouton, pas l'écran | Attendre un dessin bloquerait la P1. Motifs de la caisse, deux formats, validation du bureau `[À CONFIRMER]` |
| PDF au texte non sélectionnable (IV) | Même procédé que le reçu et la carte : PDFBox seul ne met pas l'arabe en forme | Bibliothèque de mise en page : dépendance lourde. Les mêmes données sont à l'écran et dans l'Excel |
