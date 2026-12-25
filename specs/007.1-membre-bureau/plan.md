# Implementation Plan: Ajouter ou modifier un membre du bureau

**Branch**: `007.1-membre-bureau` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

Remplacer la feuille « membre » de la SPEC 007 par une page dédiée (`/board/members/new`, `/board/members/:id`), ajouter
la page « Anciens membres » (`/board/former`) et le lien facultatif vers la fiche du registre.

## Technical Context

Java 25 / Spring Boot 4.1 / Spring Modulith ; Angular 22 (`admin`, `ui`), Tailwind 4 ; JUnit + Testcontainers, Vitest,
Playwright. Aucune dépendance ajoutée, aucune nouvelle route d'API.

## Constitution Check

- I bilingue : fonctions FR et AR, aperçu des deux. OK
- II mobile et desktop : quatre planches, e2e dans les deux formats. OK
- V rien d'inventé : pas d'années de mandat ni de noms d'exemple. OK
- VII sécurité : fiche liée visible du seul administrateur ; lien retiré à l'anonymisation. OK
- Modules : `team` → `members::api`, pas de cycle (R-01). OK

## Project Structure

- `api/.../members/api/MemberDirectory` (`lockIdentified`) ; `members/domain/MemberDirectoryService`
- `api/.../team/` : `domain/{BoardMember,TeamService}`, `infra/{BoardMemberRepository,RegistryLinkListener}`,
  `web/BoardMemberAdminController`, `web/dto/{BoardMemberAdmin,BoardMemberInput}`
- `api/src/main/resources/db/migration/V022_3__board_member_registry_link.sql`
- `web/projects/ui/src/lib/media-picker/` (variante portrait)
- `web/projects/admin/src/app/pages/board/` : `member-page.{ts,html}` (remplace `member-form.ts`), `registry-link.ts`,
  `former-page.ts`, `board-page`, `board.service`, `board.models` ; `app.routes.ts`
- `web/e2e/board-member.spec.ts`, `board.spec.ts`, `widths.spec.ts`
