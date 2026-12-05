-- SPEC 013 : caisse (comptes de trésorerie, opérations, justificatifs) et rôle Trésorier.
-- ADR-0007 : comptabilité de trésorerie, entiers MRU, solde calculé, opérations validées immuables, contre-passation.
-- Aucune opération ni aucun compte insérés (principe V) ; seules les catégories initiales tranchées en clarification.

-- Rôle Trésorier (FR-012).
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('ADMIN', 'EDITOR', 'TREASURER'));

CREATE TABLE cash_account (
    id              uuid        PRIMARY KEY,
    name            text        NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 60),
    type            text        NOT NULL CHECK (type IN ('CASH', 'BANKILY', 'MASRVI', 'BANK')),
    opening_balance bigint      NOT NULL CHECK (opening_balance >= 0),
    active          boolean     NOT NULL DEFAULT true,
    created_by      uuid        NOT NULL REFERENCES users (id),
    created_at      timestamptz NOT NULL,
    updated_by      uuid        NULL REFERENCES users (id),
    updated_at      timestamptz NULL,
    version         integer     NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX cash_account_name ON cash_account (lower(btrim(name)));

CREATE TABLE cash_category (
    id          uuid        PRIMARY KEY,
    name_fr     text        NOT NULL CHECK (btrim(name_fr) <> '' AND char_length(name_fr) <= 60),
    name_ar     text        NOT NULL CHECK (btrim(name_ar) <> '' AND char_length(name_ar) <= 60),
    direction   text        NOT NULL CHECK (direction IN ('INCOME', 'EXPENSE')),
    system_code text        NULL UNIQUE CHECK (system_code IN ('DUE')),
    active      boolean     NOT NULL DEFAULT true,
    created_at  timestamptz NOT NULL,
    updated_by  uuid        NULL REFERENCES users (id),
    updated_at  timestamptz NULL,
    version     integer     NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX cash_category_name ON cash_category (direction, lower(btrim(name_fr)));

CREATE TABLE cash_transaction (
    id                uuid        PRIMARY KEY,
    type              text        NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'TRANSFER')),
    transaction_date  date        NOT NULL,
    amount            bigint      NOT NULL CHECK (amount > 0),
    account_id        uuid        NOT NULL REFERENCES cash_account (id),
    target_account_id uuid        NULL REFERENCES cash_account (id),
    category_id       uuid        NULL REFERENCES cash_category (id),
    label             text        NOT NULL CHECK (btrim(label) <> '' AND char_length(label) <= 140),
    payee             text        NULL CHECK (payee IS NULL OR (btrim(payee) <> '' AND char_length(payee) <= 100)),
    status            text        NOT NULL CHECK (status IN ('PENDING', 'VALIDATED', 'REJECTED', 'CANCELLED')),
    created_by        uuid        NOT NULL REFERENCES users (id),
    created_at        timestamptz NOT NULL,
    updated_by        uuid        NULL REFERENCES users (id),
    updated_at        timestamptz NULL,
    decided_by        uuid        NULL REFERENCES users (id),
    decided_at        timestamptz NULL,
    reject_reason     text        NULL CHECK (reject_reason IS NULL OR char_length(reject_reason) <= 500),
    cancelled_by      uuid        NULL REFERENCES users (id),
    cancelled_at      timestamptz NULL,
    cancel_reason     text        NULL CHECK (cancel_reason IS NULL OR char_length(cancel_reason) <= 500),
    reversal_of_id    uuid        NULL UNIQUE REFERENCES cash_transaction (id),
    version           integer     NOT NULL DEFAULT 0,
    -- Un transfert a deux comptes distincts et pas de catégorie ; une recette ou une dépense, l'inverse.
    CONSTRAINT cash_transaction_shape CHECK (
        (type = 'TRANSFER' AND target_account_id IS NOT NULL AND target_account_id <> account_id AND category_id IS NULL)
        OR (type <> 'TRANSFER' AND target_account_id IS NULL AND category_id IS NOT NULL)),
    -- Seule une dépense attend une validation (FR-014).
    CONSTRAINT cash_transaction_pending_expense CHECK (status NOT IN ('PENDING', 'REJECTED') OR type = 'EXPENSE'),
    CONSTRAINT cash_transaction_rejected_reason CHECK ((status = 'REJECTED') = (reject_reason IS NOT NULL)),
    CONSTRAINT cash_transaction_cancelled CHECK (
        (status = 'CANCELLED') = (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancel_reason IS NOT NULL)),
    -- Une contre-passation est validée d'office et n'est jamais annulée.
    CONSTRAINT cash_transaction_reversal CHECK (reversal_of_id IS NULL OR status = 'VALIDATED')
);
CREATE INDEX cash_transaction_date ON cash_transaction (transaction_date DESC, created_at DESC);
CREATE INDEX cash_transaction_account ON cash_transaction (account_id);
CREATE INDEX cash_transaction_target ON cash_transaction (target_account_id) WHERE target_account_id IS NOT NULL;
CREATE INDEX cash_transaction_status ON cash_transaction (status);
CREATE INDEX cash_transaction_category ON cash_transaction (category_id);

CREATE TABLE cash_receipt (
    id             uuid        PRIMARY KEY,
    storage_key    text        NOT NULL UNIQUE CHECK (storage_key LIKE 'private/receipts/%'),
    content_type   text        NOT NULL CHECK (content_type IN ('image/jpeg', 'application/pdf')),
    size           bigint      NOT NULL CHECK (size > 0 AND size <= 15728640),
    uploaded_by    uuid        NOT NULL REFERENCES users (id),
    uploaded_at    timestamptz NOT NULL,
    transaction_id uuid        NULL UNIQUE REFERENCES cash_transaction (id)
);
CREATE INDEX cash_receipt_unattached ON cash_receipt (uploaded_at) WHERE transaction_id IS NULL;

-- Immuabilité (FR-006, SC-004) : en plus du contrôle Java, la base refuse toute suppression d'opération et toute
-- modification d'une opération validée ou annulée, sauf l'annulation elle-même (VALIDATED -> CANCELLED) qui ne touche
-- que le statut, les colonnes d'annulation et la version.
CREATE FUNCTION cash_transaction_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Une opération de caisse ne se supprime jamais (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.status IN ('VALIDATED', 'CANCELLED') THEN
        IF OLD.status = 'VALIDATED' AND NEW.status = 'CANCELLED'
           AND NEW.type = OLD.type AND NEW.transaction_date = OLD.transaction_date AND NEW.amount = OLD.amount
           AND NEW.account_id = OLD.account_id
           AND NEW.target_account_id IS NOT DISTINCT FROM OLD.target_account_id
           AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id
           AND NEW.label = OLD.label AND NEW.payee IS NOT DISTINCT FROM OLD.payee
           AND NEW.created_by = OLD.created_by AND NEW.created_at = OLD.created_at
           AND NEW.updated_by IS NOT DISTINCT FROM OLD.updated_by
           AND NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at
           AND NEW.decided_by IS NOT DISTINCT FROM OLD.decided_by
           AND NEW.decided_at IS NOT DISTINCT FROM OLD.decided_at
           AND NEW.reject_reason IS NOT DISTINCT FROM OLD.reject_reason
           AND NEW.reversal_of_id IS NOT DISTINCT FROM OLD.reversal_of_id THEN
            RETURN NEW;
        END IF;
        RAISE EXCEPTION 'Une opération validée ne se modifie pas (%).', OLD.id USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER cash_transaction_guard
    BEFORE UPDATE OR DELETE ON cash_transaction
    FOR EACH ROW EXECUTE FUNCTION cash_transaction_guard();

-- Catégories initiales (clarifications du 2026-12-02, research R-11). Identifiants fixes : les tests les retrouvent.
-- Noms arabes à relire par le bureau. Les catégories de dépenses du club restent à créer ([À CONFIRMER]).
INSERT INTO cash_category (id, name_fr, name_ar, direction, system_code, created_at) VALUES
    ('00000000-0000-7013-8000-000000000001', 'Don',        'تبرع',  'INCOME',  NULL,  now()),
    ('00000000-0000-7013-8000-000000000002', 'Cotisation', 'اشتراك', 'INCOME',  'DUE', now()),
    ('00000000-0000-7013-8000-000000000003', 'Subvention', 'منحة',  'INCOME',  NULL,  now()),
    ('00000000-0000-7013-8000-000000000004', 'Autre',      'أخرى',  'INCOME',  NULL,  now()),
    ('00000000-0000-7013-8000-000000000005', 'Autre',      'أخرى',  'EXPENSE', NULL,  now());
