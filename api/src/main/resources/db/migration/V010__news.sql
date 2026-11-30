-- SPEC 010 : actualités. Comme les actions (V006) : les colonnes portent la version PUBLIÉE, `draft` la version de
-- travail (NULL quand elle est identique à la version publiée). Une actualité publiée ne change sur le site qu'au clic
-- sur « Publier » (constitution VI). Aucune actualité n'est insérée ici (principe V).
CREATE TABLE news (
    id                 uuid        PRIMARY KEY,
    slug               text        NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 90),
    cover_id           uuid        NULL REFERENCES media (id) ON DELETE RESTRICT,
    display_date       date        NULL,
    title_fr           text        NULL CHECK (title_fr IS NULL OR (btrim(title_fr) <> '' AND char_length(title_fr) <= 100)),
    title_ar           text        NULL CHECK (title_ar IS NULL OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 100)),
    summary_fr         text        NULL CHECK (summary_fr IS NULL OR (btrim(summary_fr) <> '' AND char_length(summary_fr) <= 200)),
    summary_ar         text        NULL CHECK (summary_ar IS NULL OR (btrim(summary_ar) <> '' AND char_length(summary_ar) <= 200)),
    body_fr            text        NULL CHECK (body_fr IS NULL OR char_length(body_fr) <= 20000),
    body_ar            text        NULL CHECK (body_ar IS NULL OR char_length(body_ar) <= 20000),
    draft              jsonb       NULL,
    status             text        NOT NULL CHECK (status IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'PUBLISHED_MODIFIED')),
    scheduled_for      timestamptz NULL,
    scheduled_by       uuid        NULL REFERENCES users (id),
    first_published_at timestamptz NULL,
    version            integer     NOT NULL DEFAULT 0,
    created_by         uuid        NULL REFERENCES users (id),
    created_at         timestamptz NOT NULL,
    updated_by         uuid        NULL REFERENCES users (id),
    updated_at         timestamptz NULL,
    published_by       uuid        NULL REFERENCES users (id),
    published_at       timestamptz NULL,
    CONSTRAINT news_scheduled CHECK ((status = 'SCHEDULED') = (scheduled_for IS NOT NULL)),
    CONSTRAINT news_online_published CHECK ((status IN ('PUBLISHED', 'PUBLISHED_MODIFIED')) = (published_at IS NOT NULL)),
    CONSTRAINT news_changes_have_draft CHECK (status <> 'PUBLISHED_MODIFIED' OR draft IS NOT NULL),
    -- Une actualité en ligne a toujours sa date, son titre, son résumé et son texte en français (FR-001).
    CONSTRAINT news_online_complete CHECK (
        status NOT IN ('PUBLISHED', 'PUBLISHED_MODIFIED')
        OR (display_date IS NOT NULL AND title_fr IS NOT NULL AND summary_fr IS NOT NULL AND body_fr IS NOT NULL))
);

CREATE INDEX news_public_order ON news (status, display_date DESC, published_at DESC);
CREATE INDEX news_due ON news (scheduled_for) WHERE status = 'SCHEDULED';
