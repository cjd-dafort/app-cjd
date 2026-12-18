-- SPEC 021 : cartes de membre vérifiables (data-model.md). Ajouts seulement : compatible avec la version N-1.

-- Numéro de membre permanent (FR-001) : une séquence ne rend jamais un numéro, même après annulation.
CREATE SEQUENCE member_number_seq START 1;

ALTER TABLE member ADD COLUMN member_number integer NULL UNIQUE;
-- Photo facultative, dans l'espace privé des médias (FR-010).
ALTER TABLE member ADD COLUMN photo_key text NULL;

CREATE TABLE membership_card (
    id                 uuid PRIMARY KEY,
    -- Supprimer un membre ajouté par erreur (SPEC 014) retire ses cartes.
    member_id          uuid         NOT NULL REFERENCES member (id) ON DELETE CASCADE,
    fiscal_year        integer      NOT NULL,
    verification_code  varchar(12)  NOT NULL UNIQUE,
    member_number      integer      NOT NULL,
    printed_name       varchar(120) NOT NULL,
    category           varchar(20)  NOT NULL,
    issued_at          timestamptz  NOT NULL,
    issued_by          uuid         NOT NULL,
    valid_until        timestamptz  NOT NULL,
    status             varchar(10)  NOT NULL CHECK (status IN ('ACTIVE', 'REVOKED', 'REPLACED')),
    revocation_reason  varchar(10)  NULL CHECK (revocation_reason IN ('LOST', 'LEFT_CLUB', 'ERROR')),
    revoked_at         timestamptz  NULL,
    revoked_by         uuid         NULL,
    replaced_by        uuid         NULL REFERENCES membership_card (id),
    verification_count integer      NOT NULL DEFAULT 0,
    last_verified_at   timestamptz  NULL,
    version            integer      NOT NULL DEFAULT 0,
    CONSTRAINT membership_card_revoked_reason CHECK (status <> 'REVOKED' OR revocation_reason IS NOT NULL),
    CONSTRAINT membership_card_replaced_by CHECK (status <> 'REPLACED' OR replaced_by IS NOT NULL)
);

-- Une seule carte active par membre et par exercice.
CREATE UNIQUE INDEX membership_card_one_active ON membership_card (member_id, fiscal_year) WHERE status = 'ACTIVE';
CREATE INDEX membership_card_year_status ON membership_card (fiscal_year, status);
CREATE INDEX membership_card_member ON membership_card (member_id);
