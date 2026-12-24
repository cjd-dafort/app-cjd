# Contrat — registre (complète `specs/014-membres-cotisations/contracts/members-api.md`)

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/api/admin/members?q=&status=&category=` | ADMIN, TREASURER | liste filtrée ; `q` : nom, téléphone ou n° CJD ; lignes avec `memberNumber` (`CJD-0042` ou `null`) |
| GET | `/api/admin/members/export.xlsx?q=&status=&category=` | ADMIN | classeur ; journalisé `member.registry.exported` |

La fiche (`GET /api/admin/members/{id}`) porte aussi `memberNumber`. Anonyme : 401 ; éditeur : 403.
