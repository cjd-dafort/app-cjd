# Contrat — complète `specs/007-bureau-partenaires/contracts/team-api.yaml`

| Route (`/api/admin`) | Rôles | Corps | Réponse |
|---|---|---|---|
| `POST/PUT board-members[/{id}]` | ADMIN, EDITOR | + `termYears?` (absent = inchangé) ; `status?` pris aussi à la création (absent = actif) ; `role.fr` facultatif | membre avec `termYears` |
| `PUT board-members/status` | ADMIN, EDITOR | `{items:[{id,version}], status, order?: [id]}` | `204` ; tout ou rien ; `409` si périmé |
| `PUT audiences/order` | ADMIN | `{keys:[…4]}` | `204` ; `422` si ce ne sont pas les quatre |
| `POST board-members/export.{xlsx,pdf}` | ADMIN, EDITOR | `{ids:[…]}` | fichier |
| `POST partners/export.{xlsx,pdf}` | ADMIN, EDITOR | `{ids:[…]}` | fichier |
| `POST audiences/export.{xlsx,pdf}` | ADMIN, EDITOR | `{keys:[…]}` | fichier |

Toutes : `401` sans session, `403` sans le rôle ou sans jeton CSRF. Les exports ne contiennent jamais la fiche liée.
