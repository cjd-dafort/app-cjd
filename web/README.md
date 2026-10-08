# web — site public et backoffice (Angular 22)

| Projet | Rôle | Commande |
|---|---|---|
| `projects/site` | Site public FR/AR, rendu serveur (SSR) | `npm run start:site` → http://localhost:4200/fr |
| `projects/admin` | Backoffice (SPA), servi sous `/admin/` | `npm run start:admin` → http://localhost:4300/admin/ |
| `projects/ui` | Jetons de design et composants partagés | `npx ng build ui` |

- `npm run build` construit les trois projets, `npm test` lance les tests (Vitest).
- Les appels `/api` et `/media` sont redirigés vers l'API locale (`proxy.conf.json`, port 8080).
- Node.js ≥ 24.15 requis (Angular CLI 22).
- Règles de code : voir `web/CLAUDE.md`.
