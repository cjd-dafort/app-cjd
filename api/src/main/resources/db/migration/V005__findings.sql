-- SPEC 005 : constat et résultats de la page d'accueil. Une seule ligne (singleton, data-model.md) : colonnes = version
-- publiée, `draft` = version de travail (NULL quand elle est identique à la version publiée). Les chiffres de départ et
-- les résultats sont des tableaux ordonnés (l'ordre est la position), toujours lus et écrits en entier (R-01).
-- Aucun texte ni chiffre n'est inséré ici : tant que rien n'est publié, le site affiche des repères (principe V).
CREATE TABLE findings (
    id             smallint    PRIMARY KEY CHECK (id = 1),
    title_fr       text        NULL CHECK (title_fr IS NULL OR (btrim(title_fr) <> '' AND char_length(title_fr) <= 140)),
    title_ar       text        NULL CHECK (title_ar IS NULL OR (btrim(title_ar) <> '' AND char_length(title_ar) <= 140)),
    explanation_fr text        NULL CHECK (explanation_fr IS NULL OR (btrim(explanation_fr) <> '' AND char_length(explanation_fr) <= 600)),
    explanation_ar text        NULL CHECK (explanation_ar IS NULL OR (btrim(explanation_ar) <> '' AND char_length(explanation_ar) <= 600)),
    key_figures    jsonb       NOT NULL DEFAULT '[]'::jsonb
                               CHECK (jsonb_typeof(key_figures) = 'array' AND jsonb_array_length(key_figures) <= 2),
    exam_results   jsonb       NOT NULL DEFAULT '[]'::jsonb
                               CHECK (jsonb_typeof(exam_results) = 'array' AND jsonb_array_length(exam_results) <= 8),
    draft          jsonb       NULL,
    status         text        NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'PUBLISHED_MODIFIED')),
    version        integer     NOT NULL DEFAULT 0,
    updated_by     uuid        NULL REFERENCES users (id),
    updated_at     timestamptz NULL,
    published_by   uuid        NULL REFERENCES users (id),
    published_at   timestamptz NULL
);

INSERT INTO findings (id, status) VALUES (1, 'DRAFT');
