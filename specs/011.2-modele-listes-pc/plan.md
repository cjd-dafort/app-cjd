# Implementation Plan: Modèle commun des listes sur ordinateur

**Branch**: `011.2-modele-listes-pc` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Créer dans `ui` un modèle de liste sans logique métier (`ui-data-list`) et, dans `admin`, l'état qui le pilote
(`ListState`). L'API de la caisse trie, cherche, compte et exporte sur tout le résultat. La Caisse est la première liste
convertie ; un jeu de contrôles réutilisable attend les dix autres (lots 030 à 037).

## Technical Context

- **Langages** : Java 25 / Spring Boot 4.1 ; TypeScript 6 / Angular 22 (`ui`, `admin`). **Base** : PostgreSQL 18.
- **Dépendances** : aucune nouvelle. fastexcel et PDFBox sont déjà là (SPEC 014.1 et 021) ; tableau écrit à la main, sans Angular CDK Table.
- **Migration** : une, additive : `V022_8__cash_transaction_search.sql`.
- **Tests** : JUnit/Testcontainers, Vitest + axe, Playwright mobile et desktop.
- **Performance** : une page de liste < 500 ms pour 5 000 lignes (SC-002), mesurée en intégration.
- **Contraintes** : aucun défilement de page de 1180 × 760 à 1920 × 1080 ; export ≤ 10 000 lignes ; validation groupée ≤ 500.

## Constitution Check

Contrôle avant recherche, refait après conception : aucun blocage.

| Principe | Vérification | Statut |
|---|---|---|
| I. Bilingue | Backoffice en français ; cellules `dir="auto"`, propriétés logiques ; arabe mis en forme dans le PDF | ✅ |
| II. Mobile et desktop | Téléphone inchangé et retesté ; ordinateur sans défilement, contrôlé à quatre tailles ; recherche, tri, validation groupée, Excel et PDF sur ordinateur seulement | ⚠️ écart accepté, plus bas |
| III. Sobre | Aucune dépendance ; site non touché | ✅ |
| IV. Accessible | Vrai `<table>`, `aria-sort`, onglets aux flèches, focus rendu, résultat annoncé, axe | ✅ |
| V. Rien d'inventé | Chargement, échec et liste vide sans planche : signalés `[À CONFIRMER]` | ⚠️ justifié plus bas |
| VI. Tracé | Une ligne de journal par dépense validée et par export | ✅ |
| VII. Sécurité | 401 et 403 sur chaque route nouvelle ; colonnes de tri en liste fermée ; valeurs en paramètres SQL ; recherche jamais journalisée | ✅ |
| VIII. Simple | Aucun service ni cache nouveau | ✅ |
| IX. Testé | Un test par scénario, plus le jeu de contrôles commun | ✅ |
| X. Fidèle aux maquettes | `BO-PC-Caisse` du 2026-12-27 ; elle remplace deux décisions de la SPEC 013 (voir *Clarifications*) | ⚠️ justifié plus bas |

## Project Structure

```text
specs/011.2-modele-listes-pc/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/  cashbook-list-api.md, data-list-ui.md

api/src/main/java/mr/cjd/site/
├── common/
│   ├── SearchFold.java            # déplacé depuis dashboard.domain
│   └── listing/                   # ListExport, ListWorkbook (.xlsx), ListPdf
├── cashbook/
│   ├── domain/  TransactionService (liste, exports), BulkValidation (nouveau)
│   ├── infra/   TransactionQueries (étendu), TransactionSheet (colonnes des exports)
│   └── web/     TransactionController (étendu), dto/
└── dashboard/domain/              # imports de SearchFold
api/src/main/resources/db/migration/V022_8__cash_transaction_search.sql

web/projects/ui/src/lib/data-list/
├── data-list.{ts,spec.ts}         # cadre : barre, tableau, pied, fiche
├── data-list-pager.{ts,spec.ts}
├── data-list-export.{ts,spec.ts}  # menu « Exporter »
├── fit-rows.{ts,spec.ts}          # nombre de lignes « Auto »
└── data-list.models.ts
web/projects/admin/src/app/shared/list/
├── list-state.{ts,spec.ts}        # requête, page, tri, sélection, fiche
    (contrôles communs Vitest : web/projects/admin/src/app/testing/list-contract.ts)
web/projects/admin/src/app/pages/cash/
├── cash-page.{ts,html,spec.ts}    # choisit le journal selon la largeur
├── cash-journal-desktop.{ts,html,spec.ts}   # nouveau : ui-data-list
├── cash-journal-mobile.{ts,html,spec.ts}    # extrait, inchangé à l'écran
├── transaction-detail.{ts,html,spec.ts}     # mode fiche
└── cash.{models,service,testing}.ts
web/e2e/  list-contract.ts (nouveau), cash.spec.ts, operation-detail.spec.ts, widths.spec.ts
docs/     glossary.md, reference/specification-technique-cjd.md
```

**Structure Decision** : `ui` ne connaît que des colonnes, des lignes et des événements ; `admin/shared/list` porte
l'état ; chaque écran fournit sa configuration et ses appels. Côté API, `common.listing` écrit les fichiers à partir de
colonnes et de valeurs ; chaque module garde son SQL et ses droits.

## Complexity Tracking

| Écart | Pourquoi | Alternative écartée |
|---|---|---|
| Recherche, tri, validation groupée, Excel et PDF absents du téléphone (II) | `BO-Mobile-Caisse` ne les dessine pas ; le téléphone garde filtres, validation une par une et CSV. Écart accepté par le porteur de projet le 2026-12-27 | Concevoir ces écrans sans maquette. Ils iront dans une spec mobile une fois dessinés |
| États sans planche (V) | Une liste se charge, échoue ou est vide ; ne rien afficher serait pire | Attendre un dessin : bloquerait les lots. Validation du bureau `[À CONFIRMER]` |
| « Catégories », « Gérer » et « Contrôle et clôture » gardés sur ordinateur, absents de la planche (X) | Fonctions livrées par les SPEC 013 et 013.3 ; les retirer les rendrait inaccessibles | Les déplacer dans un autre écran : relève du lot 035 |
| Boutons de 34 à 40 px sur ordinateur (`maquette-design.md` demande 44 px) | Hauteurs de la planche, nécessaires pour tenir en 760 px ; au-dessus des 24 px de WCAG 2.2 AA ; la constitution n'impose 44 px qu'au téléphone | 44 px partout : une à deux lignes de moins par page |
