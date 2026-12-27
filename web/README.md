# web — site public et backoffice (Angular 22)

| Projet | Rôle | Commande |
|---|---|---|
| `projects/site` | Site public FR/AR, rendu serveur (SSR) | `npm run start:site` → http://localhost:4200/fr |
| `projects/admin` | Backoffice (SPA), servi sous `/admin/` | `npm run start:admin` → http://localhost:4300/admin/ |
| `projects/ui` | Jetons de design et composants partagés | `npx ng build ui` |

- `npm run build` construit les trois projets, `npm test` lance les tests (Vitest).
- Les appels `/api` et `/media` sont redirigés vers l'API locale (`proxy.conf.json`, port 8080). En production c'est Caddy qui sert `/media` : pour voir les aperçus de photos en local, lancer l'API avec `CJD_MEDIAS_SERVIR=true` (SPEC 003).
- Page d'essai du sélecteur de médias : http://localhost:4300/admin/essai-medias (développement seulement, absente en production).
- Node.js ≥ 24.15 requis (Angular CLI 22).
- Règles de code : voir `.claude/rules/front.md`, `bilingue-rtl.md` et `maquette-design.md`.

## Backoffice : connexion (SPEC 001)

- `/admin/connexion` : lien magique ou mot de passe ; `/admin/connexion/lien/:jeton` : page ouverte depuis l'e-mail (elle consomme le jeton par `POST`, jamais par `GET`) ; `/admin/mot-de-passe` ; `/admin/parametres/utilisateurs` (administrateurs).
- La session est un cookie `HttpOnly` posé par l'API ; l'application n'en lit rien. Le cookie `XSRF-TOKEN` est renvoyé automatiquement en `X-XSRF-TOKEN`.
- Les e-mails de développement arrivent dans Mailpit (http://localhost:8025).
- L'API doit tourner (voir `api/README.md`) : `proxy.conf.json` redirige `/api` vers le port 8080. Pour un autre port, passer une copie à `ng serve admin --proxy-config <fichier>`.

## Convertir une liste au modèle commun (SPEC 011.2)

Sur ordinateur, toutes les listes du backoffice utilisent `ui-data-list` ; exemple complet : la Caisse
(`admin/src/app/pages/cash/cash-journal-desktop.*`).

1. **API** : ajouter `q`, `tab`, `sort` et les nombres d'onglets à la lecture, puis `GET …/ids` et les exports
   (`common.listing`), sur le modèle de `TransactionQueries` et `TransactionController`.
2. **État** : une classe `@Injectable()` qui étend `ListState` (voir `cash-list-state.ts`), fournie par la page pour
   survivre à une page enfant.
3. **Écran** : déclarer colonnes (une seule `title`), onglets, filtres et actions, un `ng-template uiCell` par colonne et
   le corps de la fiche dans `[uiListDetail]`. Le parent est une colonne flex de hauteur définie (`h-dvh`). Un seul
   bouton doré : celui de l'en-tête redevient ordinaire quand la fiche est ouverte.
4. **Contrôles communs** : `checkListContract()` (`admin/src/app/testing/list-contract.ts`) dans le test Vitest,
   `checkList()` (`e2e/list-contract.ts`) dans le parcours, et la route dans `LISTS` de `e2e/widths.spec.ts`.

## Tests E2E (Playwright)

Un parcours par user story P1, sur Chromium **mobile (390 px)** et **desktop** (à égalité, constitution II), avec contrôle d'accessibilité axe-core (contrastes compris) dans le vrai navigateur. Ils tournent contre la pile de développement **déjà lancée** : PostgreSQL + Mailpit (`docker compose -f infra/compose.dev.yml up -d`), l'API (`CJD_COOKIE_SECURE=false ./mvnw spring-boot:run`) et le backoffice (`npm run start:admin`).

```bash
cd web
npx playwright install chromium   # une seule fois (navigateur, ~120 Mo)
npx playwright test e2e/cash.spec.ts   # sans --project : tous les formats du fichier
```

- En local, ne lancer que les parcours affectés par le changement ; la suite complète (`npm run e2e`) tourne en CI, où
  `ci-ok` bloque la fusion (SPEC 028, `.claude/rules/qualite-revues.md`).
- Les comptes de test (`e2e-*@exemple.test`) sont créés puis supprimés par les tests ; aucune adresse réelle n'est utilisée.
- Variables : `E2E_BASE_URL` (défaut `http://localhost:4300`), `E2E_MAILPIT_URL` (défaut `http://localhost:8025`), `E2E_PSQL` (commande `psql` vers la base ; défaut : `docker compose -f ../infra/compose.dev.yml exec -T db psql -U cjd -d cjd`). Pile lancée avec des ports décalés ? Voir `docs/demarrage.md` (étape 4) et adapter `E2E_PSQL`, par ex. `E2E_PSQL="docker exec -i <conteneur-db> psql -U cjd -d cjd"`.
- Chaque parcours simule un visiteur différent (en-tête `X-Forwarded-For`) pour ne pas se heurter aux limites par IP de l'API.
- Formats : `mobile` (390×844, tactile) et `desktop` (**1440×900**) pour chaque parcours ; `site-mobile` / `site-desktop` pour `/fr` et `/ar` du site public (`E2E_SITE_URL`, défaut `http://localhost:4200`) ; `widths` balaie 360, 390, 768, 1024, 1440 et 1920 px (NFR-07 : aucun défilement horizontal de la page).
- Avant les parcours, `e2e/global-setup.ts` vérifie la pile (API, backoffice 4300, site 4200, Mailpit) et affiche les commandes à lancer si un service manque. Cause fréquente : un port (5432, 8080) pris par un autre projet.
- Pile locale : base et Mailpit (`docker compose -f ../infra/compose.dev.yml up -d`), API avec `CJD_COOKIE_SECURE=false CJD_MEDIA_SERVE=true ./mvnw spring-boot:run` (le second réglage fait servir `/media` par l'API : sans lui, les aperçus de photo restent vides), puis `npm run start:admin` et `npm run start:site`. Node ≥ 24 et JDK 25 requis.
- Mises en page desktop (spec 017) : connexion et lien magique (`bo-auth-shell`), paramètres en deux colonnes, utilisateurs en tableau, glisser-déposer du sélecteur de média ; les parcours `magic-link`, `settings`, `invitation` et `media` contrôlent les deux formats.
- Un écart connu (écran sans mise en page desktop) est déclaré avec `test.fixme('spec 017: …')` ; il n'est jamais supprimé.

### Comme en CI (SPEC 028)

La CI répartit les parcours en douze lots selon les durées de `e2e/durations.json` (secondes par projet et fichier, à
actualiser quand un lot dépasse nettement les autres), chacun sur une base neuve. API lancée avec
`SPRING_CACHE_CAFFEINE_SPEC=expireAfterWrite=1s` en plus des variables ci-dessus, puis :

```bash
npm run e2e:shard -- 3/12             # rejouer un seul lot de la CI
npm run e2e:shard -- 3/12 --dry-run   # voir la répartition sans rien lancer
```

Tests de l'API d'un seul lot : `cd ../api && ./mvnw verify -Dsurefire.includesFile="$(scripts/test-shard.sh 2 4)"`.

## Mesures Lighthouse

```bash
cd web
npm run build
npm run lighthouse   # profils « mobile 4G lente » puis « desktop », 3 exécutions, médiane ; CHROME_PATH si Chrome n'est pas détecté
```

Seuils (`lighthouserc.mobile.json`, `lighthouserc.desktop.json`) : LCP ≤ 2 500 ms, poids ≤ 1 Mo, accessibilité ≥ 0,95, performance ≥ 0,9, SEO ≥ 0,95 sur `/fr` et `/ar`. Rapports dans `.lighthouseci/` (ignoré par git). L'écran de connexion du backoffice n'est pas mesuré par Lighthouse (aucun serveur statique du backoffice avant la spec 012) : son accessibilité est contrôlée par axe dans les parcours.

