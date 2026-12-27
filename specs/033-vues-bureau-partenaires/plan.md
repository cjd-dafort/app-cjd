# Implementation Plan: Vues PC — bureau et partenaires

**Branch**: `033-vues-bureau-partenaires` · **Date**: 2026-12-27 · **Spec**: [spec.md](spec.md)

## Summary

Sur ordinateur, `/board` devient l'écran à trois rubriques de `BO-PC-Bureau` : liste commune (`ui-data-list`) et fiche à
droite. Au téléphone, les écrans existants restent. L'API est étendue : années au bureau, fonction facultative, passage
groupé, ordre des publics, exports.

## Technical Context

Java 25 / Spring Boot 4.1 (module `team`), Angular 22 (`admin`, `ui`), PostgreSQL 18, Testcontainers, Vitest,
Playwright. Aucune dépendance nouvelle (glisser-déposer : `@angular/cdk`, déjà présent ; export : `common.listing`).

## Constitution Check

Spec avant code : oui. Mobile et desktop : téléphone inchangé, testé avec l'ordinateur. FR/AR : le site ne change que
par l'absence possible de fonction et l'ordre des publics. Sécurité : nouvelles routes avec 401/403 ; publics et lien
au registre réservés aux administrateurs. Rien d'inventé. Aucune violation, avant comme après conception.

## Project Structure

```text
api/src/main/java/mr/cjd/site/team/        # domain (TeamService, TeamExportService), web
api/src/main/resources/db/migration/V033__board_term_years.sql
web/projects/ui/src/lib/data-list/         # déplacement des lignes à la poignée
web/projects/ui/src/lib/media-crop/        # `ui-media-crop-page` : recadrage d'un portrait en page
web/projects/admin/src/app/pages/board/    # board-desktop, fiches membre / partenaire / public, recadrage
web/e2e/{board,board-member,partner}.spec.ts
```

**Structure Decision**: `BoardPage` affiche `bo-board-desktop` à partir de 1024 px et garde son gabarit en dessous. Les
routes `/board/members/:id`, `/board/partners/:id` et `/board/former` mènent sur ordinateur à `/board` avec la fiche ou
l'onglet ouvert (paramètres d'adresse).
