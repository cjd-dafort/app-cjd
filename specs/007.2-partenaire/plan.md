# Implementation Plan: Ajouter ou modifier un partenaire

**Branch**: `007.2-partenaire` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

Remplacer la feuille « partenaire » de la SPEC 007 par une page dédiée (`/board/partners/new`, `/board/partners/:id`),
signaler les subventions liées, garder les rapports cohérents au masquage et à la suppression, et rendre les publics
tactiles au téléphone. Aucune nouvelle table ni route.

## Technical Context

Java 25 / Spring Boot 4.1 / Spring Modulith ; Angular 22 (`admin`, `ui`), Tailwind 4 ; JUnit + Testcontainers, Vitest,
Playwright. Aucune dépendance ajoutée.

## Constitution Check

- I bilingue : textes publics inchangés (FR/AR) ; feuille des publics en FR et AR. OK
- II mobile et desktop : deux planches, e2e dans les deux formats. OK
- Rien d'inventé : aucune donnée de démonstration reprise. OK
- Sécurité : droits de la SPEC 007 inchangés ; intitulés de subvention réservés à l'administrateur. OK
- Modules : pas de cycle (R-01). OK

## Project Structure

- `api/.../team/api/` : `PartnerFundings` ; `team/domain/TeamService`, `team/web/`
- `api/.../reports/infra/PartnerGrants` ; `reports/domain/{Grant,GrantService}`
- `api/src/main/resources/db/migration/V022_2__grant_partner_reference.sql`
- `web/projects/ui/src/lib/switch/`, `media-picker/` (variante logo)
- `web/projects/admin/src/app/pages/board/partner-page.{ts,html}` (remplace `partner-form.ts`), `board-page`,
  `audience-form`, `app.routes.ts` ; `pages/reports/grant-form`
- `web/e2e/partner.spec.ts`, `board.spec.ts`, `support.ts` (subvention de test)
