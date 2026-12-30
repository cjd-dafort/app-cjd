# Contrat — SPEC 010.2

Routes inchangées (`specs/010-actualites/contracts/news-api.yaml`). Seul changement : `POST …/publish`,
`POST …/schedule` et `PUT` d'une actualité programmée répondent 422 `errors[{field:"coverId"}]` sans photo.
