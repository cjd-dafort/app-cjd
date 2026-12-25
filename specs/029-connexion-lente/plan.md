# Implementation Plan: Écrans fiables sur connexion lente

**Branch**: `029-connexion-lente` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

## Summary

Trois corrections côté front, sans nouvel écran : champs du barème en lecture seule tant que les montants ne sont pas
affichés ou qu'un enregistrement est en cours ; bouton du menu du site remplacé par un élément dépliant natif, qui répond avant
que la page soit prête ; lien « Historique » qui s'appuie sur l'adresse de la page et non sur l'action chargée. Décisions,
mesures et motifs : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6, Angular 22 (`site` en SSR, `admin`), Tailwind CSS 4 ; Node ≥ 24.15

**Primary Dependencies**: aucune ajoutée

**Storage**: N/A (ni API, ni migration, ni donnée modifiée ; pas de `data-model.md` ni de `contracts/`)

**Testing**: Vitest + axe, Playwright (mobile, desktop, site-mobile, widths), Lighthouse

**Target Platform**: navigateurs mobiles et de bureau ; ouverture du menu avant que la page soit prête : navigateurs avec
`:has()` (Safari 15.4, Chrome 105, Firefox 121 et après) ; avant, comportement actuel

**Performance Goals**: accueil inchangé (LCP < 2,5 s en mobile 4G lente, accessibilité ≥ 95, < 1 Mo)

**Constraints**: aucun script en ligne nouveau et CSP inchangée (`infra/snippets.caddy`) ; propriétés CSS logiques ; aspect
inchangé une fois la page chargée ; navigation sans JavaScript de la SPEC 027 conservée

**Scale/Scope**: 1 composant du site, 2 écrans du backoffice, 5 fichiers de parcours

## Constitution Check

| Principe | Contrôle | État |
|---|---|---|
| I Bilingue | Aucun texte ajouté au site ; menu testé en FR et AR | OK |
| II Mobile et desktop | Barème testé dans les deux formats ; menu sous 1024 px et « Historique » pendant le chargement sur ordinateur seulement, car ils n'existent pas ailleurs | OK |
| III Sobre | Aucun script ni requête en plus ; objet même de la US2 | OK |
| IV Accessible | État ouvert annoncé, clavier, focus gardé ; axe pendant et après le chargement | OK |
| V, VI | Aucun montant remplacé à l'insu de l'administrateur ; rien n'est publié | OK |
| VII Sécurité | CSP inchangée, aucune route ni droit modifié | OK |
| IX Testé | Un test par scénario ; E2E avec chargement ralenti | OK |
| X Maquettes | Même bouton, mêmes classes ; aucune planche modifiée | OK |

Contrôle refait après la conception : aucun écart, pas de suivi de complexité.

## Project Structure

### Documentation (this feature)

```text
specs/029-connexion-lente/
├── spec.md, plan.md, research.md, quickstart.md
├── checklists/requirements.md
└── tasks.md                                        # créé par /speckit-tasks
```

### Source Code (repository root)

```text
web/projects/site/src/app/components/site-header/
└── site-header.{ts,spec.ts}                        # US2 : bouton dépliant natif (R-01, R-02)

web/projects/admin/src/app/pages/
├── dues/scale-page.{ts,html,spec.ts}               # US1 : lecture seule, message de chargement (R-03, R-04)
└── actions/action-editor.{ts,spec.ts}              # US3 : historique d'après l'adresse (R-05)

web/e2e/
├── support.ts                                      # réponse ralentie, partagée par les parcours (R-06)
├── site.spec.ts                                    # premier appui, FR et AR ; openMenu en un seul appui
├── widths.spec.ts                                  # nouveau sélecteur du bouton
├── dues-scale.spec.ts                              # saisie bloquée au chargement et à l'enregistrement
└── action-history.spec.ts                          # clic pendant le chargement
```

**Structure Decision**: aucun composant nouveau. Chaque correction reste dans l'écran concerné ; seul le ralentissement des
réponses, utilisé par trois parcours, est partagé dans `support.ts`.
