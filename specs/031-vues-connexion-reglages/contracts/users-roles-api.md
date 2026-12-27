# Contrats : nouvelles routes (administrateur seul ; 401 sans session, 403 autre rôle)

## GET /api/admin/roles
`200` : `[{ "key": "SITE_CONTENT", "label": "…", "admin": true, "editor": true, "treasurer": false }]`

## GET /api/admin/users/export?format=xlsx|pdf&ids=…
Fichier des colonnes Personne, E-mail, Rôle, Statut, Connexion, Dernière activité ; `ids` : lignes et ordre voulus,
absent = tous les comptes. `400` format inconnu.

## GET /api/admin/roles/export?format=xlsx|pdf&ids=…
Colonnes Permission, Administrateur, Éditeur, Trésorier (« Oui » / « Non ») ; `ids` : clés des permissions.

Les routes existantes des comptes, du profil, de la connexion et des paramètres sont inchangées.
