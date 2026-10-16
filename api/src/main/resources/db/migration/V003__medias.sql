-- SPEC 003 : gestion des médias (photos et logos). Un média = un original conservé en privé + ses versions publiques.
CREATE TABLE media (
    id               uuid PRIMARY KEY,
    nom_origine      text        NOT NULL,
    type_mime        text        NOT NULL CHECK (type_mime IN ('image/jpeg', 'image/png', 'image/webp', 'image/svg+xml')),
    emplacement      text        NOT NULL CHECK (emplacement IN
                                     ('ACCROCHE', 'ACTION', 'ACTUALITE', 'PORTRAIT', 'LOGO_CLUB', 'LOGO_PARTENAIRE')),
    largeur          int         NOT NULL,
    hauteur          int         NOT NULL,
    poids            int         NOT NULL,
    cle_original     text        NULL,
    recadrage        jsonb       NULL,
    revision         int         NOT NULL DEFAULT 1,
    variantes        jsonb       NOT NULL,
    alt_fr           text        NULL,
    alt_ar           text        NULL,
    inutilise_depuis timestamptz NULL,
    televerse_par    uuid        NOT NULL REFERENCES utilisateur (id),
    created_at       timestamptz NOT NULL,
    updated_at       timestamptz NOT NULL,
    updated_by       uuid        NOT NULL REFERENCES utilisateur (id),
    version          int         NOT NULL DEFAULT 0,
    CONSTRAINT media_dimensions CHECK (largeur >= 0 AND hauteur >= 0 AND poids > 0 AND poids <= 15728640),
    -- FR-008 : le SVG est réservé au logo du club et aux logos de partenaires.
    CONSTRAINT media_svg_logos CHECK (type_mime <> 'image/svg+xml' OR emplacement IN ('LOGO_CLUB', 'LOGO_PARTENAIRE'))
);

CREATE INDEX media_inutilise_depuis ON media (inutilise_depuis);
CREATE INDEX media_televerse_par ON media (televerse_par);
