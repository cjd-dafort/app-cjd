# Implementation Plan: Aperçu de la version non publiée

**Branch**: `004.1-apercu-non-publie` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

## Summary

Étendre l'aperçu livré par la SPEC 004 (lien signé `?preview=<jeton>` délivré par `GET /api/admin/hero/preview`,
en-têtes `no-store`/`noindex`/`no-referrer` déjà posés par `server.ts`, bandeau `hero.preview` simple et non fixe) :
(1) bandeau **fixe** au défilement, orange, (2) action « Retour » (et « Publier » sur desktop) dans le bandeau,
(3) conservation de l'aperçu au changement de langue, (4) mention « Aucune modification non publiée »,
(5) tests par scénario, mobile et desktop, FR/AR. Aucune route REST nouvelle ; aucune migration.

## Technical Context

**Language/Version**: Java 25 / Spring Boot 4.1 (inchangé) ; TypeScript, Angular 22 (projet `site`, SSR).
**Primary Dependencies**: aucune nouvelle. **Storage**: N/A (lecture de la version de travail existante).
**Testing**: Vitest (composant bandeau, i18n, RTL) ; Playwright mobile + desktop ; JUnit existant (`HeroPreviewTests`) étendu si l'API change.
**Target Platform**: site public SSR + backoffice. **Project Type**: web (monorepo).
**Performance Goals**: aperçu affiché < 3 s mobile 4G lente ; pas de CLS dû au bandeau. **Constraints**: aucun défilement horizontal 360-1920 px ; budget front respecté. **Scale/Scope**: 1 composant, 2 clés i18n, 1 test E2E.

## Constitution Check

| Principe | Statut |
|---|---|
| II Mobile = desktop | OK : bandeau livré et testé aux deux formats ; « Publier » desktop seulement (spec) |
| VI Rien n'est public sans validation | OK : version de travail jamais visible sans jeton signé court délivré à un connecté |
| Bilingue / RTL | OK : propriétés logiques, clés `fr.json`/`ar.json` |
| Pas de nouvelle dépendance | OK |

## Project Structure

```text
web/projects/site/src/app/components/preview-banner/   # NOUVEAU : cjd-preview-banner (fixe, Retour, Publier desktop)
web/projects/site/src/app/pages/home/home.ts            # remplace le div#banner-preview par le composant
web/projects/site/src/i18n/fr.json, ar.json             # hero.preview (existe), + preview.back, preview.publish, preview.noChanges
web/projects/site/src/app/shared/language-switch        # conserve ?preview au changement de langue (à vérifier)
web/e2e/ (Playwright)                                   # parcours Aperçu -> Retour / Publier, mobile + desktop
```

Aucun changement `api/` prévu hors besoin éventuel d'exposer « version de travail identique à la publiée » (R-03).

## Complexity Tracking

Aucune violation.
