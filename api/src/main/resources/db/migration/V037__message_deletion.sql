-- SPEC 034 (FR-006) : suppression annulable d'un message, effacé définitivement ensuite. Colonnes nullables : une
-- version précédente les ignore (compatibilité N-1).
ALTER TABLE message
    ADD COLUMN deleted_at timestamptz NULL,
    ADD COLUMN deleted_by uuid        NULL REFERENCES users (id) ON DELETE SET NULL;
CREATE INDEX message_deleted_at ON message (deleted_at) WHERE deleted_at IS NOT NULL;
