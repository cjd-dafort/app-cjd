-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Bureau (6 membres), partenaires (3) et textes « Devenir partenaire ».

INSERT INTO board_member (id, name, role_fr, role_ar, portrait_id, status, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-6f5d-7141-944c-83715c87954f',
    'Cissé Yamodou',
    'Président',
    'الرئيس',
    demo_media('f8d44f1db73558e543a455f723b853c2.jpg', 'PORTRAIT'),
    'ACTIVE',
    0,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO board_member (id, name, role_fr, role_ar, portrait_id, status, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-6fb1-7e8c-8db6-30a4c416c917',
    'Fatoumata N’Diaye',
    'Vice-présidente',
    'نائبة الرئيس',
    demo_media('cf6d4d9867f5a50197732f32605c3d3d.jpg', 'PORTRAIT'),
    'ACTIVE',
    1,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO board_member (id, name, role_fr, role_ar, portrait_id, status, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-7002-796c-b970-957e950e51f3',
    'Salou Camara',
    'Secrétaire général',
    'الأمين العام',
    demo_media('a72217f085ede9917f312415113b0061.jpg', 'PORTRAIT'),
    'ACTIVE',
    2,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO board_member (id, name, role_fr, role_ar, portrait_id, status, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-7052-781b-9f16-f46288565720',
    'Dado Camara',
    'Secrétaire générale adjointe',
    'الأمينة العامة المساعدة',
    demo_media('0f92b72d409f0a274135386640d1b8aa.jpg', 'PORTRAIT'),
    'ACTIVE',
    3,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO board_member (id, name, role_fr, role_ar, portrait_id, status, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-70a4-7c85-946d-135eb6ad0903',
    'Dialla Camara',
    'Trésorière',
    'أمينة الخزينة',
    demo_media('b55622123e36965ee706424a8c9b02c1.jpg', 'PORTRAIT'),
    'ACTIVE',
    4,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO board_member (id, name, role_fr, role_ar, portrait_id, status, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-70f7-7a42-90c8-82e862851ccb',
    'Boubou Camara',
    'Trésorier adjoint',
    'أمين الخزينة المساعد',
    demo_media('1c8c647d71ae3c687dedcb041187504d.jpg', 'PORTRAIT'),
    'ACTIVE',
    5,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO partner (id, name, logo_id, link, visible, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-7181-7c4f-b889-88a851854ef2',
    'AJDD',
    demo_media('c9b11789dc852735b1c882bb8963ac3d.png', 'PARTNER_LOGO'),
    NULL,
    true,
    0,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO partner (id, name, logo_id, link, visible, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27292-71c4-7e60-8d12-f935e6680537',
    'UDDS',
    demo_media('9a448363430fe25f788828394fb8ff07.png', 'PARTNER_LOGO'),
    NULL,
    true,
    1,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO partner (id, name, logo_id, link, visible, "position", version, created_by, created_at, updated_by, updated_at) VALUES (
    '01a27293-48ff-7593-8128-657f0eb2a52c',
    'UJDG',
    demo_media('4421a458514ffaa740793f8b2b78c5a6.png', 'PARTNER_LOGO'),
    NULL,
    true,
    2,
    0,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

UPDATE audience SET
    title_fr = 'Grand public et diaspora',
    title_ar = 'عامة الناس والجالية',
    text_fr = 'Un don Bankily ou Masrvi, même modeste, finance les cours et le matériel.',
    text_ar = 'تبرّع عبر بنكيلي أو مصرفي، ولو كان بسيطًا، يموّل الدروس والأدوات.',
    version = 1,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'PUBLIC' AND title_fr IS NULL AND text_fr IS NULL;
UPDATE audience SET
    title_fr = 'ONG et bailleurs de fonds',
    title_ar = 'المنظمات غير الحكومية والجهات المانحة',
    text_fr = 'Recensement scolaire, tests de niveau et taux d’admission : chaque action est mesurée.',
    text_ar = 'إحصاء مدرسي واختبارات مستوى ونسب نجاح: كل نشاط يُقاس.',
    version = 1,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'NGO' AND title_fr IS NULL AND text_fr IS NULL;
UPDATE audience SET
    title_fr = 'Entreprises privées',
    title_ar = 'الشركات الخاصة',
    text_fr = 'Parrainez une session de révision ou offrez des fournitures scolaires.',
    text_ar = 'ارعَوا دورة مراجعة أو قدّموا أدوات مدرسية.',
    version = 1,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'COMPANY' AND title_fr IS NULL AND text_fr IS NULL;
UPDATE audience SET
    title_fr = 'Institutions publiques',
    title_ar = 'المؤسسات العمومية',
    text_fr = 'Nous travaillons déjà avec la Commission d’éducation de Dafort.',
    text_ar = 'نعمل بالفعل مع لجنة التعليم في دافورت.',
    version = 1,
    updated_by = '01a27292-0000-7000-8000-00000000de00',
    updated_at = now()
WHERE key = 'INSTITUTION' AND title_fr IS NULL AND text_fr IS NULL;
