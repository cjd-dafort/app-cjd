-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- « Qui sommes-nous » et ses quatre missions, s'ils n'ont jamais été saisis.

UPDATE about SET
    title_fr = 'Une association d’étudiants, née à Dafort en mai 2025.',
    title_ar = 'جمعية طلابية، وُلدت في دافورت في مايو 2025.',
    presentation_fr = 'Le Club des Jeunes de Dafort est une organisation communautaire composée exclusivement d’étudiants engagés pour le développement éducatif et social de notre communauté.',
    presentation_ar = 'نادي شباب دافورت منظمة مجتمعية تتكوّن حصريًا من طلاب ملتزمين بالتنمية التربوية والاجتماعية لمجتمعنا.',
    vision_fr = 'Une jeunesse instruite, disciplinée et performante, où chaque élève bénéficie d’un accompagnement adéquat pour réussir.',
    vision_ar = 'شباب متعلّم ومنضبط ومتميّز، يحظى فيه كل تلميذ بالمرافقة المناسبة لينجح.',
    action_area_fr = 'Dafort et Nouakchott',
    action_area_ar = 'دافورت ونواكشوط',
    version = 1,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE id = 1 AND title_fr IS NULL;

INSERT INTO about_mission (id, about_id, label_fr, label_ar, "position")
SELECT '24a5101e-332b-4de7-9484-13f845bf4673', 1, 'Lutter contre l’échec scolaire', 'مكافحة الفشل المدرسي', 0
WHERE NOT EXISTS (SELECT 1 FROM about_mission WHERE about_id = 1 AND "position" = 0);
INSERT INTO about_mission (id, about_id, label_fr, label_ar, "position")
SELECT 'fc786fe8-6006-4989-a150-1fc2f7e5f677', 1, 'Promouvoir l’excellence académique', 'تعزيز التميّز الأكاديمي', 1
WHERE NOT EXISTS (SELECT 1 FROM about_mission WHERE about_id = 1 AND "position" = 1);
INSERT INTO about_mission (id, about_id, label_fr, label_ar, "position")
SELECT 'c7b767a0-3d72-47ae-9e4c-9feb11678a97', 1, 'Sensibiliser les parents et les jeunes', 'توعية الآباء والشباب', 2
WHERE NOT EXISTS (SELECT 1 FROM about_mission WHERE about_id = 1 AND "position" = 2);
INSERT INTO about_mission (id, about_id, label_fr, label_ar, "position")
SELECT 'de683658-0aac-43c4-a189-c790d09049e1', 1, 'Collaborer avec les autorités et partenaires', 'التعاون مع السلطات والشركاء', 3
WHERE NOT EXISTS (SELECT 1 FROM about_mission WHERE about_id = 1 AND "position" = 3);
