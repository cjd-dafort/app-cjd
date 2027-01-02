-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Trois actualités publiées (seule la dernière a un texte arabe dans la maquette).

INSERT INTO news (id, slug, cover_id, display_date, title_fr, title_ar, summary_fr, summary_ar, body_fr, body_ar, draft, status, scheduled_for, scheduled_by, first_published_at, version, created_by, created_at, updated_by, updated_at, published_by, published_at) VALUES (
    '01a27292-6c3c-7b42-9136-83945d3163a5',
    'journee-education-pour-tous-a-dafort',
    demo_media('1b9989b1e4fb9e18c3f56be18c0264ff.jpg', 'NEWS'),
    '2025-09-08',
    'Journée « Éducation pour tous » à Dafort',
    NULL,
    'Présentation des résultats du recensement, théâtres éducatifs et prix pour les trois meilleurs élèves de chaque classe.',
    NULL,
    'Présentation des résultats du recensement, théâtres éducatifs et prix pour les trois meilleurs élèves de chaque classe.',
    NULL,
    NULL,
    'PUBLISHED',
    NULL,
    NULL,
    now(),
    1,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO news (id, slug, cover_id, display_date, title_fr, title_ar, summary_fr, summary_ar, body_fr, body_ar, draft, status, scheduled_for, scheduled_by, first_published_at, version, created_by, created_at, updated_by, updated_at, published_by, published_at) VALUES (
    '01a27292-6de3-7e9f-86ab-3b53b091e619',
    'retour-sur-la-journee-apres-mon-bac',
    demo_media('229eaf60a7c5eaa6b6e6f826e26139b0.jpg', 'NEWS'),
    '2026-07-05',
    'Retour sur la journée « Après mon bac »',
    NULL,
    'Organisée avec l’AJDD, en présence des bacheliers accompagnés pendant l’année et de plusieurs doyens du village.',
    NULL,
    'Organisée avec l’AJDD, en présence des bacheliers accompagnés pendant l’année et de plusieurs doyens du village.',
    NULL,
    NULL,
    'PUBLISHED',
    NULL,
    NULL,
    now(),
    1,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO news (id, slug, cover_id, display_date, title_fr, title_ar, summary_fr, summary_ar, body_fr, body_ar, draft, status, scheduled_for, scheduled_by, first_published_at, version, created_by, created_at, updated_by, updated_at, published_by, published_at) VALUES (
    '01a27292-6eae-7275-a8fa-a90fe2ac4a4b',
    'les-cours-de-vacances-ont-demarre-a-dafort',
    demo_media('2c2a3fabcaced5bec8a1e3979c77174b.jpg', 'NEWS'),
    '2026-08-24',
    'Les cours de vacances ont démarré à Dafort',
    'انطلاق دروس العطلة في دافورت',
    'Élèves de 6AF et 4AS : renforcer le niveau et préparer la rentrée.',
    'تلاميذ السادسة أساسي والرابعة إعدادي: تقوية المستوى والتحضير للدخول المدرسي.',
    'Le 24 août 2026, le Club des Jeunes de Dafort a lancé les cours de vacances destinés aux élèves de 6AF et de 4AS.

**Objectifs :**

- renforcer le niveau des élèves ;
- préparer la prochaine rentrée scolaire ;
- combler les difficultés rencontrées pendant l’année.',
    'في 24 أغسطس 2026، أطلق نادي شباب دافورت دروس العطلة لتلاميذ السادسة أساسي والرابعة إعدادي.

**الأهداف:**

- تقوية مستوى التلاميذ؛
- التحضير للدخول المدرسي القادم؛
- تدارك الصعوبات التي واجهوها خلال السنة.',
    NULL,
    'PUBLISHED',
    NULL,
    NULL,
    now(),
    1,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

