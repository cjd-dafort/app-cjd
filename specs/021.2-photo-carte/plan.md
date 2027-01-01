# Implementation Plan: Photo de la carte de membre (021.2)

**Branch**: `021.2-photo-carte` · **Date**: 2027-01-01 · **Spec**: [spec.md](spec.md)

## Summary

Étendre la photo de la SPEC 021 : original privé conservé avec un cadrage 4:5, recadrage sans renvoi du fichier,
annulation courte, feuille `PhotoMembre` au téléphone et page de recadrage de la SPEC 033 sur ordinateur.

## Technical Context

Java 25 / Spring Boot 4.1 (modules `members`, `cards`), PostgreSQL + Flyway, `PrivateDocuments` (module `media`),
Angular 22 (`admin`, `ui`). Tests : JUnit + Testcontainers, Vitest, Playwright. Aucune dépendance ajoutée.

## Constitution Check

- II mobile/desktop : deux planches, E2E dans les deux formats. IV : clavier, flèches, axe. V : rien d'inventé.
- VI traçabilité : chaque changement au journal. VII : routes ADMIN/TREASURER, 401/403 testés, original privé.
- Identifiants en anglais, libellés français, composants `ui` réutilisés. Aucun écart.

## Project Structure

```text
api/src/main/resources/db/migration/V039__member_photo_original.sql
api/src/main/java/mr/cjd/site/members/{domain/MemberPhotoService, domain/MemberPhotoUndo, infra, web/MemberController}
web/projects/ui/src/lib/{media.models.ts, media-crop/media-crop-page.*, membership-card/}
web/projects/admin/src/app/pages/cards/{photo-sheet.ts, card-panel.*, cards.service.ts}
web/e2e/card-photo.spec.ts
```

Après conception : contrôle inchangé.
