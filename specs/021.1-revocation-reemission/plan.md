# Implementation Plan: Carte d'un membre — générer, révoquer, réémettre

**Branch**: `021.1-revocation-reemission` · **Date**: 2027-01-01 · **Spec**: [spec.md](spec.md)

## Summary

Étendre la SPEC 021 : précision de révocation, auteur visible, annulation de la génération, raison courte du blocage ;
redessiner `bo-card-panel` d'après `BO-Mobile-Carte` et la fiche de `BO-PC-Cartes`.

## Technical Context

Java 25 / Spring Boot 4.1 (Modulith), PostgreSQL / Flyway ; Angular 22 (`admin`, `ui`). Tests : JUnit + Testcontainers,
Vitest, Playwright (mobile et desktop). Aucune dépendance ajoutée.

## Constitution Check

II (deux formats, E2E), IV (feuille `<dialog>` native, retournement au clavier, `prefers-reduced-motion`), V (repères
`[À CONFIRMER]`), VI (journal : génération, annulation, révocation), VII (401/403 sur la route ajoutée) : conformes.
Aucune dérogation.

## Structure

- `api` module `cards` : `MembershipCard`, `CardService`, `CardAdminController`, `CardDtos`, migration
  `V038__card_revocation_note.sql` ; module `members` : `MemberDirectory.Eligibility` (+ `dueSummary`).
- `web/projects/admin/src/app/pages/cards` : `card-panel.{ts,html}`, `cards.models.ts`, `cards.service.ts`.
- `web/projects/ui/src/lib/membership-card` : « QR à venir ».
- Réutilisés : `UndoToast` (011.3), `BoFormDialog` en feuille (téléphone), `ui-membership-card`, `UserNames`.
