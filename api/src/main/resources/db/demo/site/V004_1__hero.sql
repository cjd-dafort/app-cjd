-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Accroche publiée, si elle n'a jamais été saisie.

UPDATE hero SET
    title_fr = 'Aidons chaque élève de Dafort à réussir ses examens.',
    title_ar = 'لنساعد كل تلميذ في دافورت على النجاح في امتحاناته.',
    highlighted_word_fr = 'réussir',
    highlighted_word_ar = 'النجاح',
    intro_fr = 'Depuis mai 2025, des étudiants bénévoles du village donnent des cours de soutien, orientent les bacheliers et sensibilisent les familles, du fondamental au baccalauréat.',
    intro_ar = 'منذ مايو 2025، يقدّم طلاب متطوعون من القرية دروس الدعم، ويوجّهون حملة الباكالوريا، ويوعّون الأسر، من التعليم الأساسي حتى الباكالوريا.',
    button1_fr = 'Faire un don',
    button1_ar = 'تبرّع الآن',
    button2_fr = 'Devenir bénévole',
    button2_ar = 'انضم متطوعًا',
    photo_id = demo_media('385859c9e66cf524d1551fe1c8e9ea93.jpg', 'HERO'),
    status = 'PUBLISHED',
    version = 2,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now(),
    published_by = '01a27292-0000-7000-8000-00000000de00',
    published_at = now()
WHERE id = 1 AND status = 'DRAFT' AND draft IS NULL AND title_fr IS NULL;
