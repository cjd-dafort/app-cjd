-- SPEC 009 : messages du formulaire de contact (R-02, data-model.md). Table créée VIDE (principe V).
-- Aucune colonne d'adresse IP, de User-Agent ni de jeton : données minimisées (R-05).
CREATE TABLE message (
    id                   uuid        PRIMARY KEY,
    name                 text        NOT NULL CHECK (btrim(name) <> '' AND char_length(name) BETWEEN 2 AND 80),
    contact              text        NOT NULL CHECK (btrim(contact) <> '' AND char_length(contact) <= 254),
    contact_type         text        NOT NULL CHECK (contact_type IN ('EMAIL', 'PHONE')),
    profile              text        NOT NULL CHECK (profile IN ('PARENT_OR_STUDENT', 'FUTURE_VOLUNTEER', 'DONOR',
                                                               'NGO_OR_FUNDER', 'COMPANY', 'PUBLIC_INSTITUTION')),
    text                 text        NOT NULL CHECK (char_length(text) BETWEEN 10 AND 2000),
    language             text        NOT NULL CHECK (language IN ('FR', 'AR')),
    status               text        NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'READ', 'HANDLED')),
    internal_note        text        NULL CHECK (internal_note IS NULL OR (btrim(internal_note) <> '' AND char_length(internal_note) <= 2000)),
    note_updated_by      uuid        NULL REFERENCES users (id) ON DELETE SET NULL,
    note_updated_at      timestamptz NULL,
    received_at          timestamptz NOT NULL,
    read_at              timestamptz NULL,
    handled_by           uuid        NULL REFERENCES users (id) ON DELETE SET NULL,
    handled_at           timestamptz NULL,
    copy_status          text        NOT NULL CHECK (copy_status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
    copy_attempts        smallint    NOT NULL DEFAULT 0 CHECK (copy_attempts BETWEEN 0 AND 4),
    copy_next_attempt_at timestamptz NULL,
    search_text          text        NOT NULL,
    CONSTRAINT message_handled_consistent CHECK ((status = 'HANDLED') = (handled_at IS NOT NULL)),
    CONSTRAINT message_copy_pending_consistent CHECK ((copy_status = 'PENDING') = (copy_next_attempt_at IS NOT NULL))
);
CREATE INDEX message_received ON message (received_at DESC);
CREATE INDEX message_status_received ON message (status, received_at DESC);
CREATE INDEX message_copy_pending ON message (copy_status, copy_next_attempt_at) WHERE copy_status = 'PENDING';
CREATE INDEX message_handled_at ON message (handled_at) WHERE status = 'HANDLED';
