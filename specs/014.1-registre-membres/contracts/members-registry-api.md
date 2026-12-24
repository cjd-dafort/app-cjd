# Contrat — registre (complète `specs/014-membres-cotisations/contracts/members-api.md`)

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/api/admin/members?q=&status=&category=` | ADMIN, TREASURER | liste filtrée ; `q` : nom, téléphone ou n° CJD ; lignes avec `memberNumber` (`CJD-0042` ou `null`) |
| GET | `/api/admin/members/export.xlsx?status=&category=` | ADMIN | classeur ; journalisé `member.registry.exported` avec les filtres (valeurs d'énumération, `ALL` sans filtre) ; aucun texte libre |

La fiche (`GET /api/admin/members/{id}`) porte aussi `memberNumber`. Anonyme : 401 ; éditeur : 403.

**Risque de `q` sur la liste** : le texte cherché (nom, téléphone) figure dans l'adresse, donc peut se retrouver dans
les journaux d'accès (Caddy, serveur d'application) et l'historique du client. Le backoffice ne l'envoie pas (il filtre
sur place) ; tout futur client doit faire de même, ou la recherche passer dans un corps de requête.
