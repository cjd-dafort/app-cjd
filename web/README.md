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
- Règles de code : voir `web/CLAUDE.md`.

## Backoffice : connexion (SPEC 001)

- `/admin/connexion` : lien magique ou mot de passe ; `/admin/connexion/lien/:jeton` : page ouverte depuis l'e-mail (elle consomme le jeton par `POST`, jamais par `GET`) ; `/admin/mot-de-passe` ; `/admin/parametres/utilisateurs` (administrateurs).
- La session est un cookie `HttpOnly` posé par l'API ; l'application n'en lit rien. Le cookie `XSRF-TOKEN` est renvoyé automatiquement en `X-XSRF-TOKEN`.
- Les e-mails de développement arrivent dans Mailpit (http://localhost:8025).
- L'API doit tourner (voir `api/README.md`) : `proxy.conf.json` redirige `/api` vers le port 8080. Pour un autre port, passer une copie à `ng serve admin --proxy-config <fichier>`.

## Tests E2E (Playwright)

Un parcours par user story P1, sur Chromium **mobile (390 px)** et **desktop** (à égalité, constitution II), avec contrôle d'accessibilité axe-core (contrastes compris) dans le vrai navigateur. Ils tournent contre la pile de développement **déjà lancée** : PostgreSQL + Mailpit (`docker compose -f infra/compose.dev.yml up -d`), l'API (`CJD_COOKIE_SECURE=false ./mvnw spring-boot:run`) et le backoffice (`npm run start:admin`).

```bash
cd web
npx playwright install chromium   # une seule fois (navigateur, ~120 Mo)
npm run e2e
```

- Les comptes de test (`e2e-*@exemple.test`) sont créés puis supprimés par les tests ; aucune adresse réelle n'est utilisée.
- Variables : `E2E_BASE_URL` (défaut `http://localhost:4300`), `E2E_MAILPIT_URL` (défaut `http://localhost:8025`), `E2E_PSQL` (commande `psql` vers la base ; défaut : `docker compose -f ../infra/compose.dev.yml exec -T db psql -U cjd -d cjd`). Pile lancée avec des ports décalés ? Voir `docs/demarrage.md` (étape 4) et adapter `E2E_PSQL`, par ex. `E2E_PSQL="docker exec -i <conteneur-db> psql -U cjd -d cjd"`.
- Chaque parcours simule un visiteur différent (en-tête `X-Forwarded-For`) pour ne pas se heurter aux limites par IP de l'API.
- Pas encore branchés dans la CI (`.github/workflows/ci.yml`) : il faudrait lancer l'API et la base dans le job ; à faire avec la spec d'exploitation.

