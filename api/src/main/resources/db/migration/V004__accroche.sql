-- SPEC 004 : accroche de la page d'accueil. Une seule ligne (singleton, data-model.md) : colonnes = version publiée,
-- `brouillon` = version de travail (NULL quand elle est identique à la version publiée).
-- Aucun texte, aucune photo n'est inséré ici : tant que rien n'est publié, le site affiche des repères (principe V).
CREATE TABLE accroche (
    id            smallint    PRIMARY KEY CHECK (id = 1),
    titre_fr      text        NULL CHECK (titre_fr IS NULL OR (btrim(titre_fr) <> '' AND char_length(titre_fr) <= 90)),
    titre_ar      text        NULL CHECK (titre_ar IS NULL OR (btrim(titre_ar) <> '' AND char_length(titre_ar) <= 90)),
    mot_valeur_fr text        NULL CHECK (mot_valeur_fr IS NULL OR (btrim(mot_valeur_fr) <> '' AND char_length(mot_valeur_fr) <= 90)),
    mot_valeur_ar text        NULL CHECK (mot_valeur_ar IS NULL OR (btrim(mot_valeur_ar) <> '' AND char_length(mot_valeur_ar) <= 90)),
    intro_fr      text        NULL CHECK (intro_fr IS NULL OR (btrim(intro_fr) <> '' AND char_length(intro_fr) <= 220)),
    intro_ar      text        NULL CHECK (intro_ar IS NULL OR (btrim(intro_ar) <> '' AND char_length(intro_ar) <= 220)),
    bouton1_fr    text        NULL CHECK (bouton1_fr IS NULL OR (btrim(bouton1_fr) <> '' AND char_length(bouton1_fr) <= 24)),
    bouton1_ar    text        NULL CHECK (bouton1_ar IS NULL OR (btrim(bouton1_ar) <> '' AND char_length(bouton1_ar) <= 24)),
    bouton2_fr    text        NULL CHECK (bouton2_fr IS NULL OR (btrim(bouton2_fr) <> '' AND char_length(bouton2_fr) <= 24)),
    bouton2_ar    text        NULL CHECK (bouton2_ar IS NULL OR (btrim(bouton2_ar) <> '' AND char_length(bouton2_ar) <= 24)),
    photo_id      uuid        NULL REFERENCES media (id) ON DELETE RESTRICT,
    brouillon     jsonb       NULL,
    statut        text        NOT NULL CHECK (statut IN ('BROUILLON', 'PUBLIE', 'PUBLIE_MODIFIE')),
    version       integer     NOT NULL DEFAULT 0,
    modifie_par   uuid        NULL REFERENCES utilisateur (id),
    modifie_le    timestamptz NULL,
    publie_par    uuid        NULL REFERENCES utilisateur (id),
    publie_le     timestamptz NULL
);

INSERT INTO accroche (id, statut) VALUES (1, 'BROUILLON');
