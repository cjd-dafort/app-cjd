-- SPEC 033 : « Années au bureau », et la fonction française devient facultative. La version précédente lit et écrit
-- toujours la table (colonne ajoutée facultative, contrainte assouplie).
ALTER TABLE board_member ADD COLUMN term_years text NULL
    CHECK (term_years IS NULL OR (btrim(term_years) <> '' AND char_length(term_years) <= 20));
ALTER TABLE board_member ALTER COLUMN role_fr DROP NOT NULL;
