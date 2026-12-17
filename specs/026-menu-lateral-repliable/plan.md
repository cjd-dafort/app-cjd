# Implementation Plan: Menu latéral repliable

**Branch**: `026-menu-lateral-repliable` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

## Summary

Le composant `bo-sidebar` (SPEC 016) passe de groupes titrés à plat à des menus principaux en accordéon, avec un mode
réduit de 72 px (icônes, infobulles, pastilles, panneau flottant) gardé dans le navigateur. Un service `SidebarState`
porte l'état réduit, lu aussi par `bo-shell` pour la largeur de la colonne. Les totaux viennent des pastilles déjà
calculées par `NavigationService` ; le compteur des dépenses à valider s'ajoute à `/api/admin/counters`.

## Technical Context

- **Front** : Angular 22 (standalone, signals, zoneless), Tailwind 4, Vitest + Testing Library, axe ; Playwright
  (projets `mobile` et `desktop`).
- **API** : Spring Boot 4.1 ; `CountersController` (module `dashboard`) lit `CashTodoApi.pendingExpenses()` (SPEC 011).
- **Stockage** : `localStorage`, clé `cjd-bo-sidebar-collapsed`, valeur `'1'` / `'0'`.
- **Aucune migration**, aucune nouvelle dépendance.

## Constitution Check

| Principe | État |
|---|---|
| I. Bilingue | ✅ backoffice en français seul (SPEC 016) ; RTL : propriétés logiques (`start-*`, `ms-*`) |
| II. Mobile et desktop à égalité | ✅ mobile inchangé (barre d'onglets), testé dans les deux formats |
| V. Rien d'inventé | ✅ aucune entrée sans écran ; totaux tirés de l'API |
| Rôles côté API | ✅ `pendingExpenses` renvoyé à l'administrateur seulement |
| Composants réutilisables | ✅ icônes ajoutées à `UiIcon` ; le menu reste `bo-sidebar` (un seul écran) |

## Research (décisions)

- **R-01 État** : service `SidebarState` (`providedIn: 'root'`) : `collapsed` (signal, lu au démarrage depuis le
  stockage, écrit à chaque bascule), `openGroup`, `flyoutGroup`. `bo-shell` lit `collapsed` pour sa grille
  (`lg:grid-cols-[264px_…]` / `lg:grid-cols-[72px_…]`). Alternative écartée : état local au composant (la coque n'y
  aurait pas accès).
- **R-02 Menu ouvert** : calculé à partir de l'URL (`Router.events` → `NavigationEnd`) : à chaque navigation,
  `openGroup` = menu de la page affichée ; un clic l'écrase jusqu'à la navigation suivante. Le tableau de bord n'est
  dans aucun menu (groupe sans titre) : aucun menu ouvert.
- **R-03 Groupe d'une page** : par correspondance de route (`router.isActive` sur la route de chaque entrée, chemins
  imbriqués compris : `/cash/…` relève de « Caisse »).
- **R-04 Totaux** : somme des pastilles dont la valeur est un entier (`/^\d+$/`) ; « N à compléter » exclu.
- **R-05 Compteur des dépenses** : `Counters(unreadMessages, pendingExpenses)` ; `pendingExpenses` = `CashTodoApi
  .pendingExpenses().count()` si `ROLE_ADMIN`, sinon absent. `MessagesCounter` devient le lecteur des deux compteurs
  (signal `pendingExpenses` en plus), sans nouvel appel réseau.
- **R-06 Infobulles** : élément visuel `aria-hidden` affiché en CSS (`group-hover` / `group-focus-visible`), le nom
  accessible étant porté par `aria-label` du lien ou bouton : pas de doublon pour les lecteurs d'écran.
- **R-07 Panneau flottant** : `position: absolute` à `inset-inline-start: calc(100% + 14px)` ; fermé par Échap (focus
  rendu à l'icône), clic hors du menu (`document:click`), navigation, nouveau clic. Le menu réduit n'a pas de
  défilement : `overflow: visible`.
- **R-08 Mouvement** : `transition` de largeur et rotation du chevron sous `motion-safe:` seulement.

## Project Structure

```text
api/src/main/java/mr/cjd/site/dashboard/web/CountersController.java     # + pendingExpenses (ADMIN)
api/src/test/java/mr/cjd/site/dashboard/CountersTests.java              # nouveau
web/projects/ui/src/lib/icon/icon.ts                                    # + file, wallet, sidebar
web/projects/admin/src/app/layout/navigation.ts                         # icône et id de chaque menu
web/projects/admin/src/app/layout/navigation.service.ts                 # pastille caisse, totaux, menu d'une route
web/projects/admin/src/app/layout/sidebar-state.ts                      # nouveau (SidebarState)
web/projects/admin/src/app/layout/bo-sidebar.ts                         # accordéon, mode réduit, panneau flottant
web/projects/admin/src/app/layout/bo-shell.ts                           # largeur de colonne
web/projects/admin/src/app/pages/messages/messages-counter.ts           # + pendingExpenses
web/e2e/sidebar.spec.ts                                                 # nouveau (desktop ; mobile inchangé)
```

## Contracts

`GET /api/admin/counters` : `{ "unreadMessages"?: int, "pendingExpenses"?: int }` ; chaque champ absent quand le rôle
n'y a pas droit (`unreadMessages` : ADMIN, EDITOR ; `pendingExpenses` : ADMIN).

## Complexity Tracking

Aucun écart à la constitution.
