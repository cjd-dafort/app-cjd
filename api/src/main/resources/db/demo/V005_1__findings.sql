-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Constat publié, s'il n'a jamais été saisi.

UPDATE findings SET
    title_fr = 'En 2024-2025, aucun élève de Dafort n''a obtenu le brevet.',
    title_ar = 'في 2024-2025، لم ينجح أي تلميذ من دافورت في شهادة الإعدادية.',
    explanation_fr = 'La Commission d''éducation de Dafort a financé un recensement scolaire mené par le CJD. Nous avons répondu par des cours de soutien, avec un test de niveau avant et une évaluation après.',
    explanation_ar = 'موّلت لجنة التعليم في دافورت إحصاءً مدرسيًا أنجزه النادي. وكان ردّنا دروس دعم، مع اختبار مستوى قبلها وتقييم بعدها.',
    key_figures = '[{"label": {"ar": "نسبة النجاح في شهادة الإعدادية", "fr": "de réussite au brevet"}, "value": "0 %"}, {"label": {"ar": "في مسابقة دخول السنة الأولى إعدادي", "fr": "au concours d''entrée en première année du collège"}, "value": "14 %"}]'::jsonb,
    exam_results = '[{"label": {"ar": "مترشحًا لشهادة الإعدادية نجحوا في BEPC 2026، في دافورت", "fr": "candidats au brevet admis au BEPC 2026, à Dafort"}, "total": 73, "admitted": 57, "toConfirm": true}, {"label": {"ar": "مترشحًا للباكالوريا نجحوا في 2026 (6 في الدورة العادية و5 في التكميلية)", "fr": "candidats au bac admis en 2026 (6 en session normale, 5 en complémentaire)"}, "total": 34, "admitted": 11, "toConfirm": false}, {"label": {"ar": "مترشحًا للباكالوريا نجحوا في 2025 (7 في الدورة العادية و4 في التكميلية)", "fr": "candidats au bac admis en 2025 (7 en session normale, 4 en complémentaire)"}, "total": 23, "admitted": 11, "toConfirm": false}]'::jsonb,
    status = 'PUBLISHED',
    version = 2,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now(),
    published_by = '01a27292-0000-7000-8000-00000000de00',
    published_at = now()
WHERE id = 1 AND status = 'DRAFT' AND draft IS NULL AND title_fr IS NULL;
