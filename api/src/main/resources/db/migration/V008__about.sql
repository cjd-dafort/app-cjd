-- SPEC 008 : bloc « Qui sommes-nous » (texte, vision, zone d'action, missions), publication immédiate (R-03).
-- Une seule ligne, créée VIDE (principe V : aucune donnée de la maquette). La création, le siège et le récépissé
-- viennent des paramètres (SPEC 002) et ne sont pas dupliqués ici.
CREATE TABLE about (
    id              smallint    PRIMARY KEY CHECK (id = 1),
    title_fr        text        NULL CHECK (title_fr IS NULL OR (btrim(title_fr) <> '' AND char_length(title_fr) <= 90)),
    title_ar        text        NULL CHECK (title_ar IS NULL OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 90)),
    presentation_fr text        NULL CHECK (presentation_fr IS NULL OR (btrim(presentation_fr) <> '' AND char_length(presentation_fr) <= 400)),
    presentation_ar text        NULL CHECK (presentation_ar IS NULL OR (btrim(presentation_ar) <> '' AND char_length(presentation_ar) <= 400)),
    vision_fr       text        NULL CHECK (vision_fr IS NULL OR (btrim(vision_fr) <> '' AND char_length(vision_fr) <= 220)),
    vision_ar       text        NULL CHECK (vision_ar IS NULL OR (btrim(vision_ar) <> '' AND char_length(vision_ar) <= 220)),
    action_area_fr  text        NULL CHECK (action_area_fr IS NULL OR (btrim(action_area_fr) <> '' AND char_length(action_area_fr) <= 80)),
    action_area_ar  text        NULL CHECK (action_area_ar IS NULL OR (btrim(action_area_ar) <> '' AND char_length(action_area_ar) <= 80)),
    version         integer     NOT NULL DEFAULT 0,
    updated_by      uuid        NULL REFERENCES users (id),
    updated_at      timestamptz NULL
);
INSERT INTO about (id) VALUES (1);

-- Les missions sont remplacées en bloc à chaque enregistrement : pas de contrainte d'unicité sur la position
-- (l'ordre des écritures de l'ORM ne la garantirait pas en cours de transaction).
CREATE TABLE about_mission (
    id       uuid     PRIMARY KEY,
    about_id smallint NOT NULL REFERENCES about (id) ON DELETE CASCADE,
    label_fr text     NOT NULL CHECK (btrim(label_fr) <> '' AND char_length(label_fr) <= 80),
    label_ar text     NULL CHECK (label_ar IS NULL OR (btrim(label_ar) <> '' AND char_length(label_ar) <= 80)),
    position integer  NOT NULL CHECK (position BETWEEN 0 AND 7)
);
CREATE INDEX about_mission_order ON about_mission (about_id, position);
