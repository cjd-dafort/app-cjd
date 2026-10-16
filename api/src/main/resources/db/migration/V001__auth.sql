-- SPEC 001 : authentification et gestion des utilisateurs.
-- Ne jamais modifier une migration déjà commitée : en créer une nouvelle.

CREATE TABLE utilisateur (
    id                uuid PRIMARY KEY,
    email             text        NOT NULL UNIQUE,
    nom               text        NOT NULL CHECK (char_length(nom) BETWEEN 1 AND 100),
    role              text        NOT NULL CHECK (role IN ('ADMIN', 'EDITEUR')),
    statut            text        NOT NULL CHECK (statut IN ('INVITE', 'ACTIF', 'DESACTIVE')),
    mot_de_passe_hash text,
    derniere_activite timestamptz,
    created_at        timestamptz NOT NULL,
    updated_at        timestamptz NOT NULL,
    updated_by        uuid REFERENCES utilisateur (id),
    CONSTRAINT utilisateur_email_normalise CHECK (email = lower(btrim(email)))
);

CREATE TABLE jeton_connexion (
    id             uuid PRIMARY KEY,
    utilisateur_id uuid        NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
    jeton_hash     bytea       NOT NULL UNIQUE,
    type           text        NOT NULL CHECK (type IN ('CONNEXION', 'INVITATION', 'REINITIALISATION')),
    expire_le      timestamptz NOT NULL,
    utilise_le     timestamptz,
    created_at     timestamptz NOT NULL
);
CREATE INDEX jeton_connexion_utilisateur_type ON jeton_connexion (utilisateur_id, type);

-- Journal d'activité (FR-010). La spec 011 ajoutera l'affichage, pas la table.
CREATE TABLE journal (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    utilisateur_id uuid REFERENCES utilisateur (id),
    action         text        NOT NULL,
    type_contenu   text        NOT NULL,
    contenu_id     text,
    libelle        text,
    cree_le        timestamptz NOT NULL
);
CREATE INDEX journal_cree_le ON journal (cree_le DESC);

-- Tables de Spring Session JDBC (schéma officiel PostgreSQL).
CREATE TABLE SPRING_SESSION (
    PRIMARY_ID            CHAR(36) NOT NULL,
    SESSION_ID            CHAR(36) NOT NULL,
    CREATION_TIME         BIGINT   NOT NULL,
    LAST_ACCESS_TIME      BIGINT   NOT NULL,
    MAX_INACTIVE_INTERVAL INT      NOT NULL,
    EXPIRY_TIME           BIGINT   NOT NULL,
    PRINCIPAL_NAME        VARCHAR(100),
    CONSTRAINT SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
);

CREATE UNIQUE INDEX SPRING_SESSION_IX1 ON SPRING_SESSION (SESSION_ID);
CREATE INDEX SPRING_SESSION_IX2 ON SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX SPRING_SESSION_IX3 ON SPRING_SESSION (PRINCIPAL_NAME);

CREATE TABLE SPRING_SESSION_ATTRIBUTES (
    SESSION_PRIMARY_ID CHAR(36)     NOT NULL,
    ATTRIBUTE_NAME     VARCHAR(200) NOT NULL,
    ATTRIBUTE_BYTES    BYTEA        NOT NULL,
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
    CONSTRAINT SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID)
        REFERENCES SPRING_SESSION (PRIMARY_ID) ON DELETE CASCADE
);
