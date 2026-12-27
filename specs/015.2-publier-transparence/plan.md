# Implementation Plan: Publier la transparence

**Branch**: `015.2-publier-transparence` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Étendre la synthèse publique de la SPEC 015. L'API refuse un exercice en cours et ne publie que les chiffres confirmés,
grâce à une empreinte. Le backoffice refait l'éditeur d'après les deux planches : exercice, résumé, bailleurs à cocher,
confirmation ; les réglages existants restent sur le même écran. Le site public ne change pas.

## Technical Context

- **Langages** : Java 25 / Spring Boot 4.1 ; Angular 22 (`admin`). **Base** : PostgreSQL 18.
- **Dépendances** : aucune nouvelle. **Migration** : aucune (R-05).
- **Tests** : JUnit/Testcontainers, Vitest + axe, Playwright 390 et 1440 px, balayage 360–1920 px.
- **Contraintes** : montants entiers MRU ; contrat admin modifié avec son seul client, livré en même temps.

## Constitution Check

Contrôle avant recherche, refait après conception : aucun blocage.

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue | Langues publiées nommées ; textes arabes en `lang="ar" dir="rtl"` | ✅ |
| II. Mobile et desktop | Deux planches, E2E dans les deux formats ; réglages sans planche ; sans défilement de page sur ordinateur | ⚠️ justifié plus bas |
| III. Sobre | Aucune dépendance front ; site inchangé | ✅ |
| IV. Accessible | Vraies cases à cocher, focus géré dans la confirmation, axe | ✅ |
| V. Rien d'inventé | Manques signalés `[À CONFIRMER]` ; aucun exemple des planches recopié | ✅ |
| VI. Tracé | Publication confirmée ; journal existant conservé | ✅ |
| VII. Sécurité | Écriture ADMIN ; 401 et 403 testés ; règles appliquées par l'API ; aucun nom de particulier | ✅ |
| IX. Testé | Un test par scénario | ✅ |
| X. Fidèle aux maquettes | Planches identiques à l'artifact ; lignes « Donateur » non livrées | ⚠️ justifié plus bas |

## Project Structure

```text
specs/015.2-publier-transparence/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/transparency-api.md
api/src/main/java/mr/cjd/site/reports/
├── domain/  TransparencyService, TransparencySnapshot        (étendus)
└── web/     TransparencyAdminController, dto/TransparencyDtos (étendus)
web/projects/admin/src/app/pages/reports/
├── transparency-editor.{ts,html,spec.ts}   # refait d'après les planches
├── transparency-card.{ts,spec.ts}          # « Republier » ouvre l'écran
└── reports.{models,service,testing}.ts
web/e2e/transparency.spec.ts, captures-015.spec.ts, widths.spec.ts
docs/glossary.md
```

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| Réglages et dépublication sans planche (II) | Livrés par la SPEC 015 et nécessaires au calcul ; les retirer ferait perdre une fonction | Écran séparé : un aller-retour de plus avant de publier. Validation du bureau `[À CONFIRMER]` |
| Lignes « Donateur » absentes (X) | Aucun accord n'est enregistré ; décision du porteur de projet du 2026-12-27 | Saisir l'accord ici : relève de la SPEC 013.4 |
