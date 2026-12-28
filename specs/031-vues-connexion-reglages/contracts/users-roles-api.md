# Contrats : nouvelles routes (administrateur seul ; 401 sans session, 403 autre rôle)

## GET /api/admin/roles
`200` : `[{ "key": "SITE_CONTENT", "label": "…", "admin": true, "editor": true, "treasurer": false }]`

## POST /api/admin/users/export.xlsx et export.pdf (corps `{ "ids": […] }`)
Fichier des colonnes Personne, E-mail, Rôle, Statut, Connexion, Dernière activité ; `ids` : lignes et ordre voulus,
absent = tous les comptes. `422` rien à exporter.

## POST /api/admin/roles/export.xlsx et export.pdf (corps `{ "keys": […] }`)
Colonnes Permission, Administrateur, Éditeur, Trésorier (« Oui » / « Non ») .

Les routes existantes des comptes, du profil, de la connexion et des paramètres sont inchangées.
