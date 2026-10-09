## Contexte technique propre à la spec
- Stockage : volume Docker `media`, chemin `/media/{aaaa}/{mm}/{uuid}-{largeur}.{ext}`, servi directement par Caddy.
- Traitement : `imgscalr` ou `Thumbnailator` + `TwelveMonkeys` (lecture HEIC à vérifier ; à défaut conversion HEIC côté navigateur avant envoi).
- Nettoyage SVG : bibliothèque d'assainissement (ex. OWASP Java HTML Sanitizer adapté au SVG) ou rastérisation en PNG.
- Endpoints : `POST /api/admin/medias` (multipart), `PATCH /api/admin/medias/{id}` (recadrage, textes alternatifs), `DELETE /api/admin/medias/{id}`.
- Composant Angular partagé `cjd-media-picker` (aperçu, progression, recadrage).
- Justificatifs financiers (SPEC 013) : même service d'envoi, mais enregistrés sous `prive/justificatifs/{aaaa}/{uuid}.{ext}`, **jamais** routés par Caddy ; lecture uniquement par `GET /api/admin/caisse/justificatifs/{id}` après contrôle du rôle (ADR-0003). Formats : images (mêmes règles, EXIF retiré) et PDF.