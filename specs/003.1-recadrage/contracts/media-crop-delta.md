# Contrat : écarts au contrat des médias (SPEC 003)

Le contrat de référence reste `specs/003-gestion-medias/contracts/medias-api.yaml`, **mis à jour** par cette spec.
Aucune route nouvelle.

## `MediaAdmin` (réponse de `POST`, `GET`, `PATCH /api/admin/media/{id}`)

- `ratio` : ajoute la valeur `"16:9"` (emplacement `HERO`).
- `featuredRatio` : `"16:9"` pour `ACTION`, `null` sinon. *(nouveau)*
- `featuredCrop` : `Crop | null` — cadrage « mise en avant » enregistré ; `null` = plus grand 16:9 centré dans la zone principale. *(nouveau)*

## `MediaModification` (corps du `PATCH /api/admin/media/{id}`)

- `featuredCrop` *(nouveau, facultatif)* : `{x, y, w, h}` ou `null`. Absent : inchangé.
  - 422 `errors[0].field = "featuredCrop"` si l'emplacement n'a pas de cadrage de mise en avant, si la zone sort de
    l'image, n'est pas en 16:9 (±1 px) ou fait moins de 32 px de large ; 422 pour un SVG.
- `crop` : pour `HERO`, le ratio exigé passe à 16:9.
- Inchangé : `version` obligatoire (409 en cas de conflit), 401 sans session, 403 sur le logo du club pour un éditeur.

## Interface de module `MediaApi` (Java, interne)

- `Optional<PublicImage> featuredImage(UUID mediaId, Language language)` : image 16:9 d'une photo d'action ; vide si le
  média n'existe pas, n'a pas de versions 16:9, ou n'est pas une photo d'action.

## Site public

- `ActionsDisplay.Card.photo` : pour une action `featured`, l'image 16:9 (si elle existe), sinon l'image 3:2.
- `HeroDisplay.photo` : images 16:9.
