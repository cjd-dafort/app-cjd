# Implementation Plan: Modifier une action avec aperçu en direct

**Branch**: `006.3-editer-action-pc` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Séparer la fiche (réglages) de l'éditeur (contenu) selon `BO-PC-Action`, avec un aperçu qui réutilise la carte du site.
Côté API : chiffres libres, publication sans arabe, mise à la une directe.

## Technical Context

- **Langages** : Java 25 / Spring Boot 4.1 ; Angular 22 (`ui`, `site`, `admin`). **Base** : PostgreSQL 18.
- **Dépendances** : aucune nouvelle. **Migration** : `V033_1`, compatible N-1 (R-02).
- **Tests** : JUnit/Testcontainers, Vitest + axe, Playwright 390 et 1440 px, balayage 360–1920 px.

## Constitution Check

Contrôle avant recherche, refait après conception.

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue | Publier sans arabe | ⚠️ justifié plus bas |
| II. Mobile et desktop | Deux planches, E2E dans les deux formats, sans défilement de page sur ordinateur | ✅ |
| III. Sobre | Carte déplacée dans `ui`, aucun poids ajouté | ✅ |
| IV. Accessible | Raison liée au bouton, onglets clavier, axe | ✅ |
| V. Rien d'inventé | Anciennes valeurs reprises telles quelles | ✅ |
| VI. Le bureau garde la main | Une directe, tracée | ⚠️ justifié plus bas |
| VII. Sécurité | 401 et 403 testés, règles dans l'API | ✅ |
| IX. Testé | Un test par scénario | ✅ |
| X. Fidèle aux maquettes | Écarts listés dans la spec | ✅ |

## Project Structure

```text
api/src/main/java/mr/cjd/site/content/
├── domain/  Action, ActionContent, ActionResult, ActionValidation, ActionService
├── api/     ActionsDisplay
└── web/     ActionAdminController, dto/FeaturedRequest, dto/FeaturedResult
api/src/main/resources/db/migration/V033_1__action_figures.sql
web/projects/ui/src/lib/action-card/         # carte partagée site / aperçu
web/projects/ui/src/lib/media-picker/        # variante « controls »
web/projects/site/src/app/components/actions/
web/projects/admin/src/app/pages/actions/    # action-sheet (fiche), action-editor (refait), actions-page
web/e2e/action-editor.spec.ts, actions*.spec.ts, action-history.spec.ts, media-crop.spec.ts, widths.spec.ts
```

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| Publication sans arabe (I) | Réponse par défaut du point ouvert n° 35 ; jamais de repli sur le français, avertissement avant publication. Validation du bureau `[À CONFIRMER]` | Garder le blocage : contredit l'entrée de spec et la planche |
| Une appliquée sans « Publier » (VI) | Réglage de liste comme l'ordre (SPEC-006/FR-009) ; clic explicite, tracé au journal | Passer par la publication : publierait aussi une version de travail inachevée |
