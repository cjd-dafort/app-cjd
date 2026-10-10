# web/ — règles Angular

Angular 22 (standalone, signals, zoneless), Tailwind CSS 4, Transloco, Angular CDK. Node ≥ 24.15.
Référence : spec technique §9, ADR-0005, maquettes `docs/design/`.

## Projets

- `projects/site` : site public, **rendu serveur (SSR)**. Routes `/:lang` (fr|ar). La langue et `dir` sont posés par `LangueService` dans le résolveur de route, pour que le HTML serveur soit déjà correct.
- `projects/admin` : backoffice SPA servi sous `/admin/`, mobile et desktop à égalité (barre d'onglets en bas < 1024 px, menu latéral et colonnes au-delà).
- `projects/ui` : jetons de design (`src/styles/tokens.css`) et composants partagés (préfixe `ui-` : `ui-image`, `ui-media-picker`, `ui-media-crop`, `ui-counted-field`).

## Règles

- Composants standalone, `input()` / `output()` / signals ; pas de NgModule, pas de NgRx.
- Code compatible SSR dans `site` : pas d'accès direct à `window`, `document`, `localStorage` hors `afterNextRender` ou `isPlatformBrowser`.
- Identifiants en anglais (fichiers, classes, sélecteurs, routes, clés Transloco) : `docs/glossary.md`.
- Aucun texte d'interface en dur dans `site` : clés Transloco dans `src/i18n/fr.json` **et** `ar.json` (les deux, toujours).
- RTL : uniquement utilitaires logiques Tailwind (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`). Interdits : `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`.
- Couleurs et polices : uniquement les jetons (`bg-navy`, `text-gold`, `font-heading`…). Pas de couleur en dur.
- Accessibilité WCAG 2.2 AA : libellé sur chaque champ, zones tactiles ≥ 44 px (`min-h-11`), focus visible, `prefers-reduced-motion` respecté.
- Formulaires : Reactive Forms typés, message d'erreur sous le champ, focus sur le premier champ en erreur.
- Appels API : `HttpClient` / `httpResource` ; types générés depuis l'OpenAPI de l'API (à mettre en place avec la SPEC 001).
- Images du site : `NgOptimizedImage`, photo d'accroche en `priority`.
- Budget : page d'accueil < 1 Mo ; signale toute dépendance qui ajoute plus de 20 ko.

## Composants réutilisables

- Trois niveaux : `projects/ui` (préfixe `ui-`, purement présentationnels : pas d'`HttpClient`, pas de service métier, `input()` / `output()`, projection de contenu, `ChangeDetectionStrategy.OnPush`) ; `admin/src/app/layout/` et `admin/src/app/shared/` (préfixe `bo-`) ; `site/src/app/components/` (préfixe `cjd-`).
- Avant d'écrire du balisage, vérifier `ui/src/public-api.ts`. Un motif présent sur deux écrans de la maquette devient un composant `ui` ; ne pas dupliquer des classes Tailwind d'un écran à l'autre.
- Chaque composant `ui` : export dans `public-api.ts`, test Vitest, test axe (`ui/src/lib/testing/axe.ts`), aucune couleur en dur.
- Mise en page des écrans hors coque (connexion, lien magique) : `bo-auth-shell` (`admin/src/app/layout/`). Écrans à deux mises en page (mobile < 1024 px, desktop ≥ 1024 px) : classes `lg:` ; un signal `matchMedia('(min-width: 64rem)')` (`wide`) seulement quand le balisage ou un attribut ARIA diffère (ex. `aria-expanded`, tableau ou liste), jamais pour un simple style.
- Navigation du backoffice : une seule source, `admin/src/app/layout/navigation.ts` ; chaque spec qui livre un écran y ajoute son entrée.

## Intégration de la maquette

1. Lire la planche **distante** (artifact, voir `CLAUDE.md` racine) ; `docs/design/` seulement en secours.
2. Repérer les composants existants, créer ceux qui manquent dans `ui` (règle ci-dessus).
3. Convertir chaque hex en jeton (`tokens.css`) ; un hex sans jeton → ajouter le jeton dans `tokens.css` **et** `docs/design/jetons.md`.
4. Convertir `left` / `right` / `margin-left` de la maquette en propriétés logiques ; zones tactiles ≥ 44 px même si la maquette dessine moins.
5. Les données de démonstration de la maquette ne sont jamais recopiées comme contenu.

## Commandes

`npm run start:site`, `npm run start:admin`, `npm run build`, `npm test`, `npm run format`, `npm run e2e` (Playwright, mobile + desktop 1440 px + balayage 360–1920 px), `npm run lighthouse` (deux profils). Voir `web/README.md`.
