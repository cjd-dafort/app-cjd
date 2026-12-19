# Contrat UI : `cjd-preview-banner`
Entrées : `lang`, `unchanged`, `canPublish` (desktop). Sorties : événements `back`, `publish`. `role="status"`, `position: sticky/fixed` en haut, `z-index` sous le menu ouvert, bouton >= 44 px. API réutilisée : `GET /api/admin/hero/preview` (lien), endpoint de publication existant (SPEC 004). Pas de route nouvelle ; 401/403 déjà testés sur ces routes.
