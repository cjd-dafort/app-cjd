---
paths:
  - "web/**"
---
# Front Angular

Angular 22 (standalone, signals, zoneless), Tailwind CSS 4, Transloco, Angular CDK. Node ≥ 24.15.
Référence : spec technique §9, ADR-0005. Bilingue et RTL : `bilingue-rtl.md` ; maquette et composants :
`maquette-design.md`.

## Projets

- `projects/site` : site public, **rendu serveur (SSR)**, routes `/:lang` (fr|ar).
- `projects/admin` : backoffice SPA servi sous `/admin/`, mobile et desktop à égalité (barre d'onglets en bas
  < 1024 px, menu latéral et colonnes au-delà).
- `projects/ui` : jetons de design (`src/styles/tokens.css`) et composants partagés (`ui-image`, `ui-media-picker`,
  `ui-media-crop`, `ui-counted-field`…).

## Règles

- Composants standalone, `input()` / `output()` / signals ; pas de NgModule, pas de NgRx.
- Code compatible SSR dans `site` : pas d'accès direct à `window`, `document`, `localStorage` hors
  `afterNextRender` ou `isPlatformBrowser` **(hook : ssr-globals, avertissement)**.
- Accessibilité WCAG 2.2 AA : libellé sur chaque champ, zones tactiles ≥ 44 px (`min-h-11`), focus visible,
  `prefers-reduced-motion` respecté.
- Formulaires : Reactive Forms typés, message d'erreur sous le champ, focus sur le premier champ en erreur.
- Appels API : `HttpClient` / `httpResource` ; types écrits à la main dans les fichiers `*.models.ts`, alignés sur les
  DTO de l'API.
- Images du site : `NgOptimizedImage`, photo d'accroche en `priority`.
- Budget : page d'accueil < 1 Mo ; signaler toute dépendance qui ajoute plus de 20 ko.
- Écrans hors coque (connexion, lien magique) : `bo-auth-shell` (`admin/src/app/layout/`). Écrans à deux mises en
  page : classes `lg:` ; un signal `matchMedia('(min-width: 64rem)')` (`wide`) seulement quand le balisage ou un
  attribut ARIA diffère (ex. `aria-expanded`, tableau ou liste), jamais pour un simple style.
- Navigation du backoffice : une seule source, `admin/src/app/layout/navigation.ts` ; chaque spec qui livre un écran
  y ajoute son entrée.

## Commandes

`npm run start:site`, `npm run start:admin`, `npm run build`, `npm test`, `npm run format`,
`npx playwright test e2e/<parcours>.spec.ts` (parcours affectés seulement ; la suite complète, mobile + desktop
1440 px + balayage 360–1920 px, tourne en CI : `qualite-revues.md`), `npm run lighthouse` (deux profils). Voir
`web/README.md`.
