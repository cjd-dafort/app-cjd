# Implementation Plan: Vue « Rapports : catégories, subventions, soldes » (SPEC 015.3)

**Branch**: `015.3-vues-rapports` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

Sur ordinateur, les onglets « Catégories », « Subventions » et « Soldes par compte » de l'écran Rapports passent sur la
liste commune (`ui-data-list`, SPEC 011.2) avec fiche à droite et export Excel ou PDF. L'onglet est donné par `?view=`.
Le téléphone garde ses sections. L'API gagne les seuls exports ; les chiffres viennent des routes existantes.

## Technical Context

**Language/Version**: Java 25 (Spring Boot 4.1), TypeScript (Angular 22).
**Primary Dependencies**: déjà présentes (`ui-data-list`, `ListState`, `localListSource`, `ListWorkbook`, `ListPdf`).
Aucune nouvelle dépendance.
**Storage**: PostgreSQL 18 ; aucune migration.
**Testing**: JUnit et Testcontainers, Vitest, Playwright (mobile et ordinateur).
**Project Type**: monorepo `api/` + `web/`.
**Constraints**: liste sur ordinateur sans défilement de page (NFR-08) ; aucun défilement horizontal 360 à 1920 px.
**Scale/Scope**: trois listes de quelques dizaines de lignes.

## Constitution Check

| Principe | Verdict |
|---|---|
| I. Bilingue | Backoffice en français ; aucun texte public ajouté. |
| II. Mobile et desktop | Les deux formats testés ; téléphone inchangé. |
| IV. Accessible | Composant commun (clavier, annonces) ; test axe par onglet. |
| V. Rien d'inventé | Chiffres de la caisse ; « [À CONFIRMER] » conservé. |
| VII. Sécurité | Exports sous `/api/admin/reports/**` (ADMIN, TREASURER), CSRF, journalisés ; tests 401 et 403. |
| IX. Testé | Un test par scénario. |
| X. Maquettes | `BO-PC-Rapports-Categories` ; écarts listés ci-dessous. |

Aucune violation à justifier (revérifié après conception).

## Project Structure

```text
api/src/main/java/mr/cjd/site/reports/
  domain/ReportListExportService.java
  web/ReportListExportController.java
api/src/test/java/mr/cjd/site/reports/ReportListExportTests.java
web/projects/admin/src/app/pages/reports/
  report-lists.ts            # trois listes : lignes, onglets, tri
  report-lists-desktop.ts    # onglets « Catégories », « Subventions », « Soldes par compte »
  reports-page.{ts,html}     # ?view=, hauteur de la page pour les listes
web/e2e/reports-lists.spec.ts
```

**Structure Decision** : extension du module `reports` et de `pages/reports` ; aucun fichier de `ui`, aucun dictionnaire.
La route `/reports` est inchangée (paramètre de requête seulement).

## Écarts avec la planche

- « Rapport (PDF) » réservé aux fiches de subvention (l'entrée ne le prévoit pas ailleurs).
- « Accordée » et « Clôturée » gardées à côté de « En cours » et « Soldée » (SPEC 015.1, FR-004).
- « Bilan de l'exercice (Excel) » et « État des cotisations » gardés dans « Catégories » (SPEC 037).
- Recherche, tri, filtres et pages faits dans l'écran (research R-01).
- Soldes par compte sur ordinateur : la ligne « Total » disparaît avec le passage à la liste commune ; le disponible
  reste dans la bande de chiffres. Le téléphone garde sa ligne « Total ». [À CONFIRMER]
