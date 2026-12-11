-- SPEC 014 : registre des membres, barème, cotisations et paiements.
-- Chaque paiement est lié à une recette de caisse (catégorie système DUE, SPEC 013) ; l'annulation passe par la
-- contre-passation de la caisse. Aucun membre ni barème inséré (principe V : montant de la cotisation à confirmer).

CREATE TABLE member (
    id            uuid        PRIMARY KEY,
    name          text        NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 120),
    phone         text        NULL CHECK (phone ~ '^([234][0-9]{7}|\+[0-9]{6,15})$'),
    email         text        NULL CHECK (char_length(email) <= 254),
    joined_on     date        NOT NULL,
    status        text        NOT NULL CHECK (status IN ('ACTIVE', 'FORMER')),
    left_at       date        NULL,
    notes         text        NULL CHECK (char_length(notes) <= 1000),
    anonymized_at timestamptz NULL,
    search_key    text        NOT NULL,
    created_by    uuid        NOT NULL REFERENCES users (id),
    created_at    timestamptz NOT NULL,
    updated_at    timestamptz NOT NULL,
    version       integer     NOT NULL DEFAULT 0,
    CONSTRAINT member_former_left CHECK ((status = 'FORMER') = (left_at IS NOT NULL)),
    CONSTRAINT member_phone_required CHECK (phone IS NOT NULL OR anonymized_at IS NOT NULL),
    CONSTRAINT member_anonymized_empty CHECK (
        anonymized_at IS NULL OR (phone IS NULL AND email IS NULL AND notes IS NULL))
);
CREATE INDEX member_search_key ON member (search_key);
CREATE INDEX member_phone ON member (phone);
CREATE INDEX member_email ON member (lower(email));

CREATE TABLE due_scale (
    fiscal_year integer     PRIMARY KEY CHECK (fiscal_year BETWEEN 2000 AND 2100),
    amount      bigint      NOT NULL CHECK (amount > 0),
    deadline    date        NOT NULL,
    updated_by  uuid        NOT NULL REFERENCES users (id),
    updated_at  timestamptz NOT NULL,
    version     integer     NOT NULL DEFAULT 0,
    -- La date limite tombe dans l'exercice (1er septembre → 31 août).
    CONSTRAINT due_scale_deadline_in_year CHECK (
        deadline BETWEEN make_date(fiscal_year, 9, 1) AND make_date(fiscal_year + 1, 8, 31))
);

CREATE TABLE due (
    id            uuid    PRIMARY KEY,
    member_id     uuid    NOT NULL REFERENCES member (id),
    fiscal_year   integer NOT NULL CHECK (fiscal_year BETWEEN 2000 AND 2100),
    custom_amount bigint  NULL CHECK (custom_amount >= 0),
    custom_reason text    NULL CHECK (char_length(custom_reason) <= 500),
    version       integer NOT NULL DEFAULT 0,
    CONSTRAINT due_member_year UNIQUE (member_id, fiscal_year),
    CONSTRAINT due_custom_reason CHECK (
        custom_amount IS NULL OR (custom_reason IS NOT NULL AND btrim(custom_reason) <> ''))
);

CREATE TABLE due_payment (
    id                  uuid        PRIMARY KEY,
    due_id              uuid        NOT NULL REFERENCES due (id),
    cash_transaction_id uuid        NOT NULL UNIQUE REFERENCES cash_transaction (id),
    amount              bigint      NOT NULL CHECK (amount > 0),
    paid_on             date        NOT NULL,
    recorded_by         uuid        NOT NULL REFERENCES users (id),
    recorded_at         timestamptz NOT NULL
);
CREATE INDEX due_payment_due ON due_payment (due_id);
