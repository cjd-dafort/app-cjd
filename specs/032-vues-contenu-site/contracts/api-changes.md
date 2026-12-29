# Changements d'API

- `/api/admin/hero/**`, `/api/admin/findings/**` : ADMIN **et EDITOR** ; 401 sans session ; 403 pour TREASURER.
- `PUT /api/admin/findings` : 422 au-delà de 4 résultats (« 4 maximum »).
- `POST /api/admin/findings/publish` : 422 si un résultat est « à confirmer » (« Un chiffre reste à confirmer »).
- `POST /api/admin/hero/publish` : 422 si le mot en or manque dans le titre ou si l'introduction dépasse 220
  caractères, en français ou en arabe.
- Médias : `ratio` peut valoir `27:20` ou `12:7`.

## Exports des listes (FR-002, SPEC 011.2)

`POST /api/admin/actions/export.{xlsx,pdf}` et `POST /api/admin/news/export.{xlsx,pdf}` : corps `{ "ids": [uuid] }` (1000 au plus),
réponse binaire `no-store`. ADMIN et EDITOR ; 401 sans session, 403 sinon. Journal : `actions.exported`, `news.exported`.
