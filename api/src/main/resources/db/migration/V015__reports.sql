-- SPEC 015 : rapports, subventions et transparence (data-model.md). Aucune migration antérieure n'est modifiée.

-- Rapports : opérations validées, hors contre-passations, par date (research R-03).
CREATE INDEX cash_transaction_report ON cash_transaction (status, transaction_date) WHERE reversal_of_id IS NULL;

-- Subvention (le mot « grant » est réservé en SQL).
CREATE TABLE grant_funding (
    id                    uuid        PRIMARY KEY,
    funder                text        NOT NULL CHECK (btrim(funder) <> '' AND char_length(funder) <= 100),
    title                 text        NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 140),
    granted_amount        bigint      NOT NULL CHECK (granted_amount > 0),
    start_date            date        NOT NULL,
    end_date              date        NOT NULL,
    agreement_reference   text        NULL CHECK (agreement_reference IS NULL
                                          OR (btrim(agreement_reference) <> '' AND char_length(agreement_reference) <= 100)),
    agreement_key         text        NULL,
    agreement_size        bigint      NULL,
    action_id             uuid        NULL,
    partner_id            uuid        NULL,
    status                text        NOT NULL CHECK (status IN ('ONGOING', 'CLOSED')),
    created_by            uuid        NOT NULL REFERENCES users (id),
    created_at            timestamptz NOT NULL,
    updated_by            uuid        NULL REFERENCES users (id),
    updated_at            timestamptz NULL,
    version               integer     NOT NULL DEFAULT 0,
    CONSTRAINT grant_funding_period CHECK (start_date <= end_date)
);
CREATE INDEX grant_funding_status ON grant_funding (status, start_date DESC);

-- Rattachement d'une opération à une subvention et/ou à une action : la ligne cash_transaction n'est jamais modifiée.
CREATE TABLE transaction_allocation (
    transaction_id uuid        PRIMARY KEY REFERENCES cash_transaction (id),
    grant_id       uuid        NULL REFERENCES grant_funding (id),
    action_id      uuid        NULL,
    updated_by     uuid        NOT NULL REFERENCES users (id),
    updated_at     timestamptz NOT NULL,
    version        integer     NOT NULL DEFAULT 0,
    CONSTRAINT transaction_allocation_not_empty CHECK (grant_id IS NOT NULL OR action_id IS NOT NULL)
);
CREATE INDEX transaction_allocation_grant ON transaction_allocation (grant_id) WHERE grant_id IS NOT NULL;
CREATE INDEX transaction_allocation_action ON transaction_allocation (action_id) WHERE action_id IS NOT NULL;

-- Trace des rattachements (ajout seulement).
CREATE TABLE transaction_allocation_history (
    id             uuid        PRIMARY KEY,
    transaction_id uuid        NOT NULL REFERENCES cash_transaction (id),
    grant_before   uuid        NULL,
    grant_after    uuid        NULL,
    action_before  uuid        NULL,
    action_after   uuid        NULL,
    changed_by     uuid        NOT NULL REFERENCES users (id),
    changed_at     timestamptz NOT NULL
);
CREATE INDEX transaction_allocation_history_transaction ON transaction_allocation_history (transaction_id, changed_at);

-- Synthèse publique : une par exercice, brouillon et copie figée (spec technique §3.4).
CREATE TABLE transparency_report (
    id           uuid        PRIMARY KEY,
    fiscal_year  integer     NOT NULL UNIQUE,
    draft        jsonb       NOT NULL,
    published    jsonb       NULL,
    status       text        NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'PUBLISHED_MODIFIED')),
    version      integer     NOT NULL DEFAULT 0,
    updated_by   uuid        NULL REFERENCES users (id),
    updated_at   timestamptz NULL,
    published_by uuid        NULL REFERENCES users (id),
    published_at timestamptz NULL,
    CONSTRAINT transparency_report_published_state CHECK ((published IS NULL) = (status = 'DRAFT'))
);
CREATE INDEX transparency_report_published ON transparency_report (fiscal_year DESC) WHERE published IS NOT NULL;
