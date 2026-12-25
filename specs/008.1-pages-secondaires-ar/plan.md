# Implementation Plan: Pages secondaires du site en arabe (SPEC 008.1)

**Branch**: `008.1-pages-secondaires-ar` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008.1-pages-secondaires-ar/spec.md`

## Summary

Les quatre écrans arabes (section Actualités, page d'une actualité, Transparence, vérification d'une carte) existent
depuis les SPEC 010, 015 et 021. Cette spec **corrige l'existant**, sans nouvelle page, route, API, migration ni
dépendance : montants et pourcentages affichés dans le bon sens, accord arabe du nombre de dons, dates de la vérification
alignées sur les planches, exercices non inversés dans les phrases, libellés des planches, noms des services de partage sortis du code. Elle ajoute une liste de
relecture français / arabe, contrôlée en CI, et un point à cocher dans la procédure de mise en production. Le sélecteur
de langue garde déjà la page courante : il reçoit des tests, pas de code. Décisions : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6, Angular 22 (`site`, `ui`) ; Node.js ≥ 24.15 pour le script de relecture ; API Java 25
inchangée

**Primary Dependencies**: Angular 22 (signaux, SSR), Tailwind CSS 4, Transloco, `Intl` (intégré au navigateur et à Node).
**Aucune dépendance ajoutée.**

**Storage**: aucun changement

**Testing**: Vitest (+ axe) ; Playwright projets `mobile`, `desktop`, `site-mobile`, `site-desktop`, `widths` ; Lighthouse

**Target Platform**: site public, navigateurs mobiles et desktop, avec ou sans JavaScript

**Project Type**: web — monorepo ; `web/`, `docs/` et une étape de `.github/workflows/ci.yml`

**Performance Goals**: LCP < 2,5 s en mobile 4G lente ; aucune requête ajoutée

**Constraints**: propriétés CSS logiques (hook rtl) ; mêmes clés FR et AR (hook i18n-keys) ; pages françaises et écrans du
backoffice inchangés (FR-012) ; aucun défilement horizontal de 360 à 1920 px ; bascule à 1024 px

**Scale/Scope**: 4 écrans, 1 composant `ui` ajouté, 2 étendus, 1 script

## Constitution Check

| Principe / règle | Verdict | Justification |
|---|---|---|
| I. Bilingue à égalité | ✅ | Objet de la spec ; « WhatsApp » et « Facebook » du partage sortent du code. |
| II. Mobile et desktop à égalité | ✅ | Huit planches lues ; E2E dans les deux formats ; pages arabes ajoutées au contrôle des largeurs. |
| III. Sobre en données | ✅ | Ni requête ni dépendance ajoutée. |
| IV. Accessible | ✅ | axe sur les quatre écrans ; résumé du graphique ponctué en arabe ; statut français marqué `lang="fr"`. |
| V. Rien d'inventé | ✅ | Aucun contenu de planche recopié ; relecteur `[À DÉSIGNER]`. |
| VI. Le bureau garde la main | ✅ | Cycle de publication inchangé. |
| VII. Sécurité par défaut | ✅ | Aucune route ni donnée nouvelle ; la vérification reste `noindex` et `no-store`. |
| VIII. Simple à exploiter | ✅ | Rien à déployer de plus ; un point à cocher dans la procédure. |
| IX. Testé avant d'être livré | ✅ | Table scénario → test dans [quickstart.md](quickstart.md). |
| X. Fidèle aux maquettes | ✅ | Écarts traités ou justifiés (spec, « Écarts constatés » ; research R-04 et R-05). |
| Composants répétés | ✅ | Nombre + devise, présent cinq fois, devient `ui-money`. |
| Identifiants anglais | ✅ | `UiMoney`, `arabic-review.mjs` ; aucun terme métier nouveau. |
| Migrations | ✅ | Aucune. |

**Post-conception** : mêmes verdicts.

## Project Structure

### Documentation (this feature)

```text
specs/008.1-pages-secondaires-ar/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/ui-components.md        (ui-money, ui-stacked-bar, ui-share-bars)
├── contracts/arabic-review.md        (script et liste de relecture)
├── checklists/requirements.md
└── tasks.md                          (/speckit-tasks)
```

### Source Code (repository root)

```text
web/projects/ui/src/lib/money/money.ts (+ .spec.ts)                 nouveau : nombre isolé, devise dans le sens de lecture
web/projects/ui/src/lib/stacked-bar/stacked-bar.ts (+ .spec.ts)     ui-money, pourcentage isolé, séparateurs du résumé
web/projects/ui/src/lib/share-bars/share-bars.ts (+ .spec.ts)       ui-money, pourcentage isolé
web/projects/ui/src/public-api.ts                                   export de ui-money
web/projects/site/src/app/transparency/transparency-section.ts      ui-money, accord du nombre de dons, séparateurs
web/projects/site/src/app/shared/isolate-years.ts (+ .spec.ts)      nouveau : exercice « 2025-2026 » non inversé en arabe
web/projects/site/src/app/news/format-date.ts                       format de date commun, et heure sur 24 h
web/projects/site/src/app/verify-card/verify-card-page.ts           dates communes, libellé du code sur desktop
web/projects/site/src/app/pages/news/news-page.ts                   noms des services de partage traduits
web/projects/site/src/i18n/fr.json, ar.json                         clés de data-model.md
web/projects/site/src/app/**/*.spec.ts                              tests des écrans touchés
web/e2e/{news,transparency,cards-verify,widths}.spec.ts             parcours étendus, mobile ET desktop
web/e2e/support.ts                                                  contrôle « aucun français » du contenu arabe
web/scripts/arabic-review.mjs (+ .test.mjs)                         nouveau : liste de relecture
web/package.json, .github/workflows/ci.yml                          commande et contrôle de la liste
docs/relecture/008.1-textes-arabes.md                               nouveau : liste générée, corrections et accord
docs/runbooks/mise-en-production.md                                 point « textes arabes relus »
```

**Structure Decision** : extension du code des SPEC 008, 010, 015 et 021 ; aucun changement dans `api/`.

## Périmètre

| Élément | Ici | Ailleurs |
|---|---|---|
| Quatre écrans arabes et leur changement de langue | Oui | — |
| En-tête et pied de page | Relus et listés, non modifiés | SPEC 008 |
| Page de liste des actualités (`/:lang/actualites` de l'entrée du plan) | Non, elle n'existe pas (R-01) | — |
| Textes arabes saisis pour le bilan | Non | SPEC 015, 015.2 |
| Libellé « Code vérifié : » de la planche française desktop | Non (FR-012), signalé | SPEC 021 |

## Dépendances à valider

Aucune.

## Complexity Tracking

Aucune violation à justifier.
