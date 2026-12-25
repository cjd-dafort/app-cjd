-- SPEC 015.1 : objet de la subvention en arabe et statut « Accordée » (promise, pas encore démarrée).
-- Compatible N-1 (R-01) : colonnes ajoutées seulement ; « status » garde ONGOING et CLOSED, que l'ancienne API lit
-- comme une énumération de deux valeurs. Une subvention accordée y est donc vue « En cours ».

ALTER TABLE grant_funding
    ADD COLUMN title_ar text NULL
        CONSTRAINT grant_funding_title_ar CHECK (title_ar IS NULL
            OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 140)),
    ADD COLUMN awaiting_start boolean NOT NULL DEFAULT false;
