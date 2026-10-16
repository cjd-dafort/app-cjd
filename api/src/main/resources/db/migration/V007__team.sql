-- SPEC 007 : bureau, partenaires, publics « Devenir partenaire ». Publication immédiate : pas de version de travail
-- (research.md R-03). Aucune donnée de contenu n'est insérée (principe V), sauf les quatre lignes FIXES des publics, vides.
CREATE TABLE board_member (
    id          uuid        PRIMARY KEY,
    name        text        NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 80),
    role_fr     text        NOT NULL CHECK (btrim(role_fr) <> '' AND char_length(role_fr) <= 80),
    role_ar     text        NULL CHECK (role_ar IS NULL OR (btrim(role_ar) <> '' AND char_length(role_ar) <= 80)),
    portrait_id uuid        NULL REFERENCES media (id) ON DELETE RESTRICT,
    status      text        NOT NULL CHECK (status IN ('ACTIVE', 'FORMER')),
    position    integer     NOT NULL CHECK (position >= 0),
    version     integer     NOT NULL DEFAULT 0,
    created_by  uuid        NULL REFERENCES users (id),
    created_at  timestamptz NOT NULL,
    updated_by  uuid        NULL REFERENCES users (id),
    updated_at  timestamptz NULL
);
CREATE INDEX board_member_order ON board_member (status, position);

CREATE TABLE partner (
    id         uuid        PRIMARY KEY,
    name       text        NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 80),
    logo_id    uuid        NOT NULL REFERENCES media (id) ON DELETE RESTRICT,
    link       text        NULL CHECK (link IS NULL OR (char_length(link) <= 300 AND link ~* '^https?://')),
    visible    boolean     NOT NULL DEFAULT true,
    position   integer     NOT NULL CHECK (position >= 0),
    version    integer     NOT NULL DEFAULT 0,
    created_by uuid        NULL REFERENCES users (id),
    created_at timestamptz NOT NULL,
    updated_by uuid        NULL REFERENCES users (id),
    updated_at timestamptz NULL
);
CREATE INDEX partner_order ON partner (visible, position);

CREATE TABLE audience (
    key        text        PRIMARY KEY CHECK (key IN ('PUBLIC', 'NGO', 'COMPANY', 'INSTITUTION')),
    position   integer     NOT NULL CHECK (position BETWEEN 0 AND 3),
    title_fr   text        NULL CHECK (title_fr IS NULL OR (btrim(title_fr) <> '' AND char_length(title_fr) <= 80)),
    title_ar   text        NULL CHECK (title_ar IS NULL OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 80)),
    text_fr    text        NULL CHECK (text_fr IS NULL OR (btrim(text_fr) <> '' AND char_length(text_fr) <= 300)),
    text_ar    text        NULL CHECK (text_ar IS NULL OR (btrim(text_ar) <> '' AND char_length(text_ar) <= 300)),
    version    integer     NOT NULL DEFAULT 0,
    updated_by uuid        NULL REFERENCES users (id),
    updated_at timestamptz NULL
);
INSERT INTO audience (key, position) VALUES ('PUBLIC', 0), ('NGO', 1), ('COMPANY', 2), ('INSTITUTION', 3);
