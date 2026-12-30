# Implementation Plan: Modifier une actualité avec aperçu en direct

**Branch**: `010.2-editer-actualite-pc` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

Refaire l'éditeur d'actualité du backoffice selon `BO-PC-Actualite` et `BO-Mobile-Actualite`, sur le modèle de la
006.3 : un bouton principal selon le statut, sa raison, la carte du site en direct, la garde de sortie. Côté API, une
seule règle : photo exigée pour publier ou programmer.

## Technical Context

- **Langages** : Java 25 / Spring Boot 4.1 ; Angular 22 (`ui`, `site`, `admin`). **Base** : PostgreSQL 18.
- **Dépendances** : aucune nouvelle. **Migration** : aucune (V038 non utilisée).
- **Tests** : JUnit/Testcontainers, Vitest + axe, Playwright 390 et 1440 px (écrits ici, lancés ensuite).
- **Contraintes** : LCP, budget et tailles inchangés ; pas de nouvelle route API.

## Constitution Check

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue | Champs FR / AR, avertissement avant publication | OK |
| II. Mobile et desktop | Deux planches, deux formats E2E | OK |
| III. Sobre | Carte du site déplacée dans `ui`, aucun poids ajouté | OK |
| IV. Accessible | Raison liée au bouton, onglets clavier, axe | OK |
| V. Rien d'inventé | Repères `[Titre]` dans l'aperçu vide | OK |
| VI. Le bureau garde la main | Le site ne change que par « Publier » ou « Programmer » | OK |
| VII. Sécurité | Règle vérifiée par l'API ; routes et droits inchangés | OK |
| IX. Testé | Un test par scénario | OK |
| X. Fidèle aux maquettes | Écarts listés dans research.md | OK |

## Project Structure

```text
api/src/main/java/mr/cjd/site/content/domain/NewsValidation.java     # photo exigée
web/projects/ui/src/lib/news-card/                                   # carte partagée site / aperçu
web/projects/site/src/app/components/news/news-card.ts               # enveloppe de ui-news-card
web/projects/admin/src/app/pages/news/
├── news-content.ts        # raison du blocage, arabe, carte d'aperçu
├── news-editor.{ts,html}  # refait
└── news-preview.ts        # boîte « Aperçu » (article + partage)
web/projects/admin/src/app/app.routes.ts   # garde de sortie
web/projects/admin/src/styles.css          # barre d'onglets masquée dans l'éditeur
web/e2e/news.spec.ts, widths.spec.ts
```

## Complexity Tracking

Aucune violation.
