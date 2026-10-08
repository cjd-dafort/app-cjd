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

## Backoffice : connexion (SPEC 001)

- `/admin/connexion` : lien magique ou mot de passe ; `/admin/connexion/lien/:jeton` : page ouverte depuis l'e-mail (elle consomme le jeton par `POST`, jamais par `GET`) ; `/admin/mot-de-passe` ; `/admin/parametres/utilisateurs` (administrateurs).
- La session est un cookie `HttpOnly` posé par l'API ; l'application n'en lit rien. Le cookie `XSRF-TOKEN` est renvoyé automatiquement en `X-XSRF-TOKEN`.
- Les e-mails de développement arrivent dans Mailpit (http://localhost:8025).
- L'API doit tourner (voir `api/README.md`) : `proxy.conf.json` redirige `/api` vers le port 8080. Pour un autre port, passer une copie à `ng serve admin --proxy-config <fichier>`.
