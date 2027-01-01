# Modèle (021.2) — `V039__member_photo_original.sql` (ajouts seuls, compatible N-1)

`member` : `photo_original_key text NULL`, `photo_crop_x|y|w|h int NULL` (tous nuls ou tous remplis),
`photo_revision int NOT NULL DEFAULT 0`. `photo_key` reste la photo affichée (4:5).

`member_photo_undo` : `member_id uuid PK → member ON DELETE CASCADE`, `photo_key`, `original_key`,
`crop_x|y|w|h` (nullables : état précédent), `revision int` (révision que l'annulation défait), `author uuid`,
`changed_at timestamptz`.

Règles : cadrage 4:5 à 1 px près, dans l'image, largeur ≥ 64 ; 5 Mo ; 40 Mpx ; ajout et cadrage refusés (409) à un
membre « Ancien » ; anonymisation et suppression effacent photo, original et état précédent.
