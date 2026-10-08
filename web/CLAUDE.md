# web/ — règles Angular

Angular 22 (standalone, signals, zoneless), Tailwind CSS 4, Transloco, Angular CDK. Node ≥ 24.15.
Référence : spec technique §9, ADR-0005, maquettes `docs/design/`.

## Projets

- `projects/site` : site public, **rendu serveur (SSR)**. Routes `/:lang` (fr|ar). La langue et `dir` sont posés par `LangueService` dans le résolveur de route, pour que le HTML serveur soit déjà correct.
- `projects/admin` : backoffice SPA servi sous `/admin/`, pensé d'abord pour le téléphone (barre d'onglets en bas < 1024 px, menu latéral au-delà).
- `projects/ui` : jetons de design (`src/styles/tokens.css`) et composants partagés.

## Règles

- Composants standalone, `input()` / `output()` / signals ; pas de NgModule, pas de NgRx.
- Code compatible SSR dans `site` : pas d'accès direct à `window`, `document`, `localStorage` hors `afterNextRender` ou `isPlatformBrowser`.
- Aucun texte d'interface en dur dans `site` : clés Transloco dans `src/i18n/fr.json` **et** `ar.json` (les deux, toujours).
- RTL : uniquement utilitaires logiques Tailwind (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`). Interdits : `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`.
- Couleurs et polices : uniquement les jetons (`bg-nuit`, `text-or`, `font-titre`…). Pas de couleur en dur.
- Accessibilité WCAG 2.2 AA : libellé sur chaque champ, zones tactiles ≥ 44 px (`min-h-11`), focus visible, `prefers-reduced-motion` respecté.
- Formulaires : Reactive Forms typés, message d'erreur sous le champ, focus sur le premier champ en erreur.
- Appels API : `HttpClient` / `httpResource` ; types générés depuis l'OpenAPI de l'API (à mettre en place avec la SPEC 001).
- Images du site : `NgOptimizedImage`, photo d'accroche en `priority`.
- Budget : page d'accueil < 1 Mo ; signale toute dépendance qui ajoute plus de 20 ko.

## Commandes

`npm run start:site`, `npm run start:admin`, `npm run build`, `npm test`, `npm run format`.
