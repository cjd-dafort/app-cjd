-- SPEC 021.2 : photo d'origine, cadrage 4:5 et état précédent (« Annuler »). Ajouts seuls : compatible N-1.
ALTER TABLE member ADD COLUMN photo_original_key text NULL;
ALTER TABLE member ADD COLUMN photo_crop_x integer NULL;
ALTER TABLE member ADD COLUMN photo_crop_y integer NULL;
ALTER TABLE member ADD COLUMN photo_crop_w integer NULL;
ALTER TABLE member ADD COLUMN photo_crop_h integer NULL;
ALTER TABLE member ADD COLUMN photo_revision integer NOT NULL DEFAULT 0;

CREATE TABLE member_photo_undo (
    member_id    uuid PRIMARY KEY REFERENCES member (id) ON DELETE CASCADE,
    photo_key    text NULL,
    original_key text NULL,
    crop_x       integer NULL,
    crop_y       integer NULL,
    crop_w       integer NULL,
    crop_h       integer NULL,
    revision     integer NOT NULL,
    author       uuid NOT NULL,
    changed_at   timestamptz NOT NULL
);
