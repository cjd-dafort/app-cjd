-- SPEC 006.2 : historique des versions d'une action. Une ligne = un instantané complet du contenu (même JSON que
-- `action.draft`, mise en avant et résultats compris). Jamais modifiée après sa création ; supprimée avec l'action.
-- Ajout seul : compatible avec la version précédente de l'API (SPEC 012).
CREATE TABLE action_revision (
    id               uuid        PRIMARY KEY,
    action_id        uuid        NOT NULL REFERENCES action (id) ON DELETE CASCADE,
    kind             text        NOT NULL CHECK (kind IN ('CREATED', 'SAVED', 'PUBLISHED', 'RESTORED')),
    content          jsonb       NOT NULL,
    restored_from_id uuid        NULL REFERENCES action_revision (id) ON DELETE SET NULL,
    created_by       uuid        NULL REFERENCES users (id),
    created_at       timestamptz NOT NULL
);

CREATE INDEX action_revision_by_action ON action_revision (action_id, id DESC);

-- Versions initiales des actions existantes (research R-07). Aucune version antérieure n'est inventée : seules la
-- version publiée et la version de travail déjà enregistrées sont reprises, avec leurs auteurs et dates.

-- Version publiée : reconstruite depuis les colonnes publiées et `action_result`.
INSERT INTO action_revision (id, action_id, kind, content, created_by, created_at)
SELECT uuidv7(),
       a.id,
       'PUBLISHED',
       jsonb_build_object(
           'photoId', a.photo_id,
           'date', a.action_date,
           'schoolYear', a.school_year,
           'place', jsonb_build_object('fr', a.place_fr, 'ar', a.place_ar),
           'title', jsonb_build_object('fr', a.title_fr, 'ar', a.title_ar),
           'description', jsonb_build_object('fr', a.description_fr, 'ar', a.description_ar),
           'shortNote', jsonb_build_object('fr', a.short_note_fr, 'ar', a.short_note_ar),
           'featured', a.featured,
           'results', COALESCE(
               (SELECT jsonb_agg(
                           jsonb_build_object(
                               'admitted', r.admitted,
                               'total', r.total,
                               'label', jsonb_build_object('fr', r.label_fr, 'ar', r.label_ar))
                           ORDER BY r.position)
                  FROM action_result r
                 WHERE r.action_id = a.id),
               '[]'::jsonb)),
       a.published_by,
       a.published_at
  FROM action a
 WHERE a.published_at IS NOT NULL;

-- Version de travail enregistrée depuis (brouillon différent de la version publiée).
INSERT INTO action_revision (id, action_id, kind, content, created_by, created_at)
SELECT uuidv7(), a.id, 'SAVED', a.draft, a.updated_by, a.updated_at
  FROM action a
 WHERE a.draft IS NOT NULL
   AND a.published_at IS NOT NULL;

-- Action jamais publiée : sa version de travail est sa seule version (créée puis, le cas échéant, enregistrée).
INSERT INTO action_revision (id, action_id, kind, content, created_by, created_at)
SELECT uuidv7(),
       a.id,
       CASE WHEN a.updated_at IS NULL OR a.updated_at = a.created_at THEN 'CREATED' ELSE 'SAVED' END,
       a.draft,
       COALESCE(a.updated_by, a.created_by),
       COALESCE(a.updated_at, a.created_at)
  FROM action a
 WHERE a.published_at IS NULL
   AND a.draft IS NOT NULL;
