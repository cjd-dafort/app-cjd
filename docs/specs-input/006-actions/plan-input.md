## Contexte technique propre à la spec
- Endpoints : `GET /api/public/actions?lang=&annee=`, `GET|POST /api/admin/actions`, `GET|PUT|DELETE /api/admin/actions/{id}`, `POST /api/admin/actions/{id}/publier`, `POST /api/admin/actions/{id}/depublier`, `PUT /api/admin/actions/ordre`.
- JPA `@Version` pour le verrou optimiste ; réponse 409 avec auteur et date de la version concurrente.
- Écrans : liste + éditeur en deux colonnes FR | AR sur PC ; onglets FR / AR et barre d'actions collante sur mobile (maquettes « Modifier une action »).
