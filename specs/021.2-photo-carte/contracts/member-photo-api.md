# API photo (ADMIN, TREASURER) — `/api/admin/members/{id}/photo`

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `` | — | JPEG 4:5 ; 404 sans photo |
| GET | `/original` | — | JPEG d'origine ; 404 |
| GET | `/framing` | — | `{width, height, crop: {x,y,w,h} \| null, revision}` ; 404 |
| PUT | `` | multipart `file` + `x,y,w,h` | `{hasPhoto, revision}` ; 413, 415, 422, 409 |
| PUT | `/framing` | `{x,y,w,h}` | `{hasPhoto, revision}` ; 404, 422, 409 |
| DELETE | `` | — | `{hasPhoto: false, revision}` |
| POST | `/undo` | `{revision}` | `{hasPhoto, revision}` ; 409 hors délai, autre auteur, photo changée |

Réponses `no-store` et `nosniff`. Journal : `member.photo.updated`, `member.photo.removed`, `member.photo.restored`.
