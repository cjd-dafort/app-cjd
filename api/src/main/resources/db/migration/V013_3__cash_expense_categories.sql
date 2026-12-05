-- SPEC 013, clarification du 2026-12-04 (FR-009) : catégories de dépenses créées dès l'installation, d'après la
-- maquette BO-PC-Operation (« Autres dépenses » correspond à « Autre », déjà créée par V013).
-- Noms arabes proposés, à relire par le bureau ; l'administrateur peut renommer ou désactiver chaque catégorie.
-- ON CONFLICT DO NOTHING : une base où l'administrateur a déjà créé l'une d'elles (index unique cash_category_name
-- sur direction et nom français) garde la sienne.
INSERT INTO cash_category (id, name_fr, name_ar, direction, system_code, created_at) VALUES
    ('00000000-0000-7013-8000-000000000006', 'Cours et fournitures', 'دروس ولوازم', 'EXPENSE', NULL, now()),
    ('00000000-0000-7013-8000-000000000007', 'Transport',            'نقل',         'EXPENSE', NULL, now()),
    ('00000000-0000-7013-8000-000000000008', 'Restauration',         'إطعام',       'EXPENSE', NULL, now()),
    ('00000000-0000-7013-8000-000000000009', 'Communication',        'تواصل',       'EXPENSE', NULL, now()),
    ('00000000-0000-7013-8000-000000000010', 'Frais financiers',     'رسوم مالية',  'EXPENSE', NULL, now()),
    ('00000000-0000-7013-8000-000000000011', 'Fonctionnement',       'تسيير',       'EXPENSE', NULL, now())
ON CONFLICT DO NOTHING;
