# Changements d'API

- `/api/admin/hero/**`, `/api/admin/findings/**` : ADMIN **et EDITOR** ; 401 sans session ; 403 pour TREASURER.
- `PUT /api/admin/findings` : 422 au-delà de 4 résultats (« 4 maximum »).
- `POST /api/admin/findings/publish` : 422 si un résultat est « à confirmer » (« Un chiffre reste à confirmer »).
- `POST /api/admin/hero/publish` : 422 si le mot en or manque dans le titre ou si l'introduction dépasse 220
  caractères, en français ou en arabe.
- Médias : `ratio` peut valoir `27:20` ou `12:7`.
