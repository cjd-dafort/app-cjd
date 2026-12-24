# Implementation Plan: Correction de défauts d'usage et d'accessibilité

**Branch**: `027-correction-defauts` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

## Summary

Corriger cinq défauts existants, sans nouvel écran : navigation du site sans JavaScript (CSS seul), focus initial et ordre des
boutons des confirmations du backoffice, focus et phrases datées de l'historique d'une action, nom du lien « mon compte » du
menu réduit, attentes de deux parcours Playwright. S'y ajoutent les liens de section du site (R-09), découverts pendant
l'implémentation, et un test unitaire en échec sur `main` (R-10). Décisions et motifs : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (`site` en SSR, `admin`), Tailwind CSS 4.3 ; Node ≥ 24.15

**Primary Dependencies**: aucune ajoutée

**Storage**: N/A (ni API, ni migration, ni donnée modifiée ; pas de `data-model.md` ni de `contracts/`)

**Testing**: Vitest + axe, Playwright (mobile, desktop, site-mobile, site-desktop, widths), Lighthouse

**Target Platform**: navigateurs mobiles et de bureau ; sans JavaScript : Chrome 120, Firefox 113, Safari 17 et après

**Performance Goals**: accueil inchangé (LCP < 2,5 s en mobile 4G lente, accessibilité ≥ 95)

**Constraints**: aucun script en ligne nouveau (CSP de la SPEC 012) ; propriétés CSS logiques ; aspect inchangé (FR-004, FR-008)

**Scale/Scope**: 1 composant du site, 1 composant partagé et 4 écrans du backoffice, 1 menu, 2 parcours

## Constitution Check

| Principe | Contrôle | État |
|---|---|---|
| I Bilingue | Aucun texte ajouté au site ; FR et AR testés sans JavaScript | OK |
| II Mobile et desktop | Tests dans les deux formats ; 360 à 1920 px sans JavaScript | OK |
| III Sobre | « s'affiche sans JavaScript » : objet de la US1 ; quelques classes CSS | OK |
| IV Accessible | WCAG 2.4.3, 2.5.3 ; axe sur les écrans touchés | OK |
| V, VI | Aucune donnée ; aucun contenu publié ou retiré par erreur (US2) | OK |
| VII Sécurité | CSP inchangée, aucune route ni droit modifié | OK |
| IX Testé | Un test par scénario ; E2E des parcours P1 dans les deux formats | OK |
| X Maquettes | Aspect inchangé ; sans JavaScript, aucune planche : même palette et mêmes liens | OK |

Contrôle refait après la conception : aucun écart, pas de suivi de complexité.

## Project Structure

### Documentation (this feature)

```text
specs/027-correction-defauts/
├── spec.md, plan.md, research.md, quickstart.md, tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
web/projects/site/src/
├── index.html                                      # retrait du bloc <noscript>
├── app/components/site-header/site-header.{ts,spec.ts}
├── app/shared/anchor-link.{ts,spec.ts}              # liens vers une section (R-09)
├── app/components/{hero,findings,support,site-footer}/*.ts
└── app/pages/home/home.spec.ts                     # dictionnaire arabe attendu (R-10)

web/projects/admin/src/app/
├── shared/bo-confirm-dialog.{ts,spec.ts}           # focus initial, ordre des boutons
├── pages/actions/action-editor.{html,spec.ts}      # publication : focus sur la confirmation
├── pages/findings/findings.{html,spec.ts}          # idem
├── pages/home-page/home-page.{html,spec.ts}        # idem
├── pages/{board,members,messages,news}/*.spec.ts   # focus initial des confirmations risquées
├── pages/actions/action-history.{ts,html,spec.ts}  # focus après chargement, nom de « Restaurer »
├── pages/actions/revision-summary.{ts,spec.ts}     # phrase datée d'une version
└── layout/bo-sidebar.{ts,spec.ts}                  # nom du lien « mon compte »

web/e2e/
├── site.spec.ts                                    # sans JavaScript, liens de section
├── action-history.spec.ts, messages.spec.ts, news.spec.ts   # touche Entrée, ordre de tabulation
├── dashboard.spec.ts, sidebar.spec.ts, hero.spec.ts, transparency.spec.ts, support.ts
```

**Structure Decision**: aucun composant nouveau. La règle « ouvrir sur le bouton sans effet » vit dans `bo-confirm-dialog`, une
seule fois, pour les confirmations présentes et futures.
