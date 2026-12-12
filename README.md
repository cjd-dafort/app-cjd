# Site et backoffice du Club des Jeunes de Dafort (C.J.D.)

Site public bilingue français / arabe, pensé d'abord pour le téléphone, et backoffice qui permet au bureau de l'association de tout mettre à jour sans développeur.

| Dossier | Contenu |
|---|---|
| `api/` | API Spring Boot 4.1 · Java 25 · PostgreSQL 18 (monolithe modulaire Spring Modulith) |
| `web/` | Angular 22 : `site` (rendu serveur), `admin` (backoffice), `ui` (jetons de design) |
| `infra/` | Docker Compose (dev et production), Caddy |
| `docs/reference/` | Spécification fonctionnelle et spécification technique |
| `docs/adr/` | Décisions d'architecture |
| `docs/specs-input/` | Entrées prêtes pour les commandes Spec Kit |
| `docs/design/` | Maquettes : captures, sources, images, jetons |
| `.claude/` | Configuration Claude Code : permissions, hooks, sous-agents de revue |

**Pour démarrer : [`docs/demarrage.md`](docs/demarrage.md).**

Méthode : spec-driven development avec [GitHub Spec Kit](https://github.com/github/spec-kit) et Claude Code. Règles pour Claude : [`CLAUDE.md`](CLAUDE.md) et [`.claude/rules/`](.claude/rules/).
