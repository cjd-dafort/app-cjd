-- SPEC 006.2 : versions initiales des actions de démonstration (V006_1), insérées par SQL après la migration de
-- structure qui n'a donc pas pu les reprendre. Appliqué une seule fois, jamais en production. Ne touche que les actions
-- sans aucune version (une base déjà migrée les a reçues de `V006_2__action_revisions.sql` de la structure).
-- Les actions de démonstration sont toutes publiées et sans brouillon : seule la version publiée est reprise.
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
 WHERE a.published_at IS NOT NULL
   AND a.draft IS NULL
   AND NOT EXISTS (SELECT 1 FROM action_revision v WHERE v.action_id = a.id);
