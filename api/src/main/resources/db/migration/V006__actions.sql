-- SPEC 006 : actions du club. Une ligne par action : colonnes = version publiée, `draft` = version de travail (NULL
-- quand elle est identique à la version publiée), comme l'accroche (data-model.md). Les résultats publiés sont dans
-- `action_result`, où la règle « admis ≤ total » est vérifiée par la base (spec technique §12) ; ceux de la version de
-- travail restent dans `draft`. Aucune action n'est insérée ici (principe V).
CREATE TABLE action (
    id                uuid        PRIMARY KEY,
    photo_id          uuid        NULL REFERENCES media (id) ON DELETE RESTRICT,
    action_date       date        NULL,
    school_year       integer     NULL CHECK (school_year IS NULL OR school_year >= 2024),
    place_fr          text        NULL CHECK (place_fr IS NULL OR (btrim(place_fr) <> '' AND char_length(place_fr) <= 80)),
    place_ar          text        NULL CHECK (place_ar IS NULL OR (btrim(place_ar) <> '' AND char_length(place_ar) <= 80)),
    title_fr          text        NULL CHECK (title_fr IS NULL OR (btrim(title_fr) <> '' AND char_length(title_fr) <= 140)),
    title_ar          text        NULL CHECK (title_ar IS NULL OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 140)),
    description_fr    text        NULL CHECK (description_fr IS NULL OR (btrim(description_fr) <> '' AND char_length(description_fr) <= 300)),
    description_ar    text        NULL CHECK (description_ar IS NULL OR (btrim(description_ar) <> '' AND char_length(description_ar) <= 300)),
    short_note_fr     text        NULL CHECK (short_note_fr IS NULL OR (btrim(short_note_fr) <> '' AND char_length(short_note_fr) <= 80)),
    short_note_ar     text        NULL CHECK (short_note_ar IS NULL OR (btrim(short_note_ar) <> '' AND char_length(short_note_ar) <= 80)),
    featured          boolean     NOT NULL DEFAULT false,
    position          integer     NOT NULL DEFAULT 0,
    draft             jsonb       NULL,
    draft_school_year integer     NOT NULL CHECK (draft_school_year >= 2024),
    status            text        NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'PUBLISHED_MODIFIED')),
    version           integer     NOT NULL DEFAULT 0,
    created_by        uuid        NULL REFERENCES users (id),
    created_at        timestamptz NOT NULL,
    updated_by        uuid        NULL REFERENCES users (id),
    updated_at        timestamptz NULL,
    published_by      uuid        NULL REFERENCES users (id),
    published_at      timestamptz NULL,
    -- SC-002 : une action en ligne a toujours son titre dans les deux langues, sa date, son année et sa photo.
    CONSTRAINT action_published_complete CHECK (
        status = 'DRAFT'
        OR (title_fr IS NOT NULL AND title_ar IS NOT NULL AND action_date IS NOT NULL
            AND school_year IS NOT NULL AND photo_id IS NOT NULL)),
    CONSTRAINT action_featured_published CHECK (NOT featured OR status <> 'DRAFT')
);

-- Une seule action mise en avant par année scolaire (FR-008).
CREATE UNIQUE INDEX action_featured_per_year ON action (school_year) WHERE featured;
CREATE INDEX action_public_order ON action (status, school_year, position);

CREATE TABLE action_result (
    action_id uuid     NOT NULL REFERENCES action (id) ON DELETE CASCADE,
    position  integer  NOT NULL CHECK (position BETWEEN 0 AND 3),
    admitted  integer  NOT NULL,
    total     integer  NOT NULL CHECK (total BETWEEN 1 AND 100000),
    label_fr  text     NULL CHECK (label_fr IS NULL OR (btrim(label_fr) <> '' AND char_length(label_fr) <= 120)),
    label_ar  text     NULL CHECK (label_ar IS NULL OR (btrim(label_ar) <> '' AND char_length(label_ar) <= 120)),
    PRIMARY KEY (action_id, position),
    CHECK (admitted BETWEEN 0 AND total)
);
