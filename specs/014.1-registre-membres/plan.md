# Implementation Plan: Registre des membres et fiche

**Branch**: `014.1-registre-membres` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

Compléter le registre de la SPEC 014 : numéro CJD et filtres côté API, export `.xlsx` réservé à l'administrateur,
entrée « Membres » dans la navigation, liste et fiche côte à côte sur grand écran, fiche modifiable sur place.

## Technical Context

Java 25 / Spring Boot 4.1 ; Angular 22 (`admin`). **Dépendance ajoutée** : `org.dhatim:fastexcel` (Apache-2.0, API
seule, aucun poids côté front) pour écrire le classeur ; alternative écartée : écrire le format OOXML à la main.
Aucune migration : `member.member_number` existe (SPEC 021). Tests : JUnit/Testcontainers, Vitest, Playwright 390 et
1440 px.

## Constitution Check

| Principe | Vérification | Statut |
|---|---|---|
| II. Mobile et desktop à égalité | Planches `BO-Mobile-Registre`, `BO-Mobile-Membre`, `BO-PC-Registre` ; E2E des deux formats | ✅ |
| III. Sobre en données | Export sans notes ni motif d'exemption | ✅ |
| V. Rien d'inventé | Membre sans carte : « Sans numéro » | ✅ |
| VII. Sécurité par défaut | Export ADMIN (URL et méthode) ; 401/403 testés ; journal sans nom ni coordonnées | ✅ |
| X. Fidèle aux maquettes | Planches lues (version 1798115224-1721) | ✅ |

## Project Structure

```text
api/src/main/java/mr/cjd/site/common/MemberNumbers.java     # format CJD-NNNN partagé avec cards
api/src/main/java/mr/cjd/site/members/domain/MemberSearch.java
api/src/main/java/mr/cjd/site/members/domain/MemberRegistryExport.java
web/projects/admin/src/app/pages/members/                   # page maître-détail, fiche, formulaire intégré
web/e2e/members.spec.ts
```
