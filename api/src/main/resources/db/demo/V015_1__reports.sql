-- SPEC 025 : lot de démonstration généré depuis le contenu de la SPEC 020 (ancien scripts/demo/data.mjs, retiré).
-- Appliqué une seule fois, jamais en production ; ne remplace jamais une ligne existante (research R-02).

-- Deux subventions [DÉMO], leurs versements rattachés et la synthèse publiée de l'exercice précédent (français seulement : textes arabes [À CONFIRMER]).

INSERT INTO grant_funding (id, funder, title, granted_amount, start_date, end_date, agreement_reference, agreement_key, agreement_size, action_id, partner_id, status, created_by, created_at, updated_by, updated_at, version) VALUES (
    '01a27293-5116-7d5a-9a18-292fadceb601',
    '[DÉMO] Bailleur fictif A',
    '[DÉMO] Cours du bac',
    50000,
    make_date(demo_fiscal_year() - 1, 9, 1),
    make_date(demo_fiscal_year(), 8, 31),
    NULL,
    NULL,
    NULL,
    NULL,
    '01a27292-7181-7c4f-b889-88a851854ef2',
    'ONGOING',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO grant_funding (id, funder, title, granted_amount, start_date, end_date, agreement_reference, agreement_key, agreement_size, action_id, partner_id, status, created_by, created_at, updated_by, updated_at, version) VALUES (
    '01a27293-5155-74d8-8f8b-d0a78baee8c6',
    '[DÉMO] Bailleur fictif B',
    '[DÉMO] Fournitures',
    20000,
    make_date(demo_fiscal_year(), 9, 1),
    make_date(demo_fiscal_year() + 1, 8, 31),
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    'ONGOING',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO cash_transaction (id, type, transaction_date, amount, account_id, target_account_id, category_id, label, payee, status, created_by, created_at, updated_by, updated_at, decided_by, decided_at, reject_reason, cancelled_by, cancelled_at, cancel_reason, reversal_of_id, version) VALUES (
    '01a27293-5128-71a4-950b-4fcf24580f43',
    'INCOME',
    make_date(demo_fiscal_year(), 6, 15),
    25000,
    '01a27293-499b-79f7-9784-30aeb4224cde',
    NULL,
    '00000000-0000-7013-8000-000000000003',
    '[DÉMO] Versement [DÉMO] Cours du bac',
    NULL,
    'VALIDATED',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO cash_transaction (id, type, transaction_date, amount, account_id, target_account_id, category_id, label, payee, status, created_by, created_at, updated_by, updated_at, decided_by, decided_at, reject_reason, cancelled_by, cancelled_at, cancel_reason, reversal_of_id, version) VALUES (
    '01a27293-5162-7473-ba76-9da2adfed2fd',
    'INCOME',
    current_date,
    10000,
    '01a27293-499b-79f7-9784-30aeb4224cde',
    NULL,
    '00000000-0000-7013-8000-000000000003',
    '[DÉMO] Versement [DÉMO] Fournitures',
    NULL,
    'VALIDATED',
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0)
ON CONFLICT DO NOTHING;

INSERT INTO transaction_allocation (transaction_id, grant_id, action_id, updated_by, updated_at, version) VALUES (
    '01a27293-5128-71a4-950b-4fcf24580f43',
    '01a27293-5116-7d5a-9a18-292fadceb601',
    NULL,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    0)
ON CONFLICT DO NOTHING;

INSERT INTO transaction_allocation (transaction_id, grant_id, action_id, updated_by, updated_at, version) VALUES (
    '01a27293-5162-7473-ba76-9da2adfed2fd',
    '01a27293-5155-74d8-8f8b-d0a78baee8c6',
    NULL,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    0)
ON CONFLICT DO NOTHING;

INSERT INTO transaction_allocation_history (id, transaction_id, grant_before, grant_after, action_before, action_after, changed_by, changed_at) VALUES (
    '01a27293-5141-792c-a873-99744354deee',
    '01a27293-5128-71a4-950b-4fcf24580f43',
    NULL,
    '01a27293-5116-7d5a-9a18-292fadceb601',
    NULL,
    NULL,
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO transaction_allocation_history (id, transaction_id, grant_before, grant_after, action_before, action_after, changed_by, changed_at) VALUES (
    '01a27293-5173-74cf-aeab-9b7275be47af',
    '01a27293-5162-7473-ba76-9da2adfed2fd',
    NULL,
    '01a27293-5155-74d8-8f8b-d0a78baee8c6',
    NULL,
    NULL,
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;

INSERT INTO transparency_report (id, fiscal_year, draft, published, status, version, updated_by, updated_at, published_by, published_at) VALUES (
    '01a27293-5189-78e0-a14b-cb55e420dd91',
    demo_fiscal_year() - 1,
    '{"ar": {"intro": "", "remaining": "", "directShare": "", "remainingNone": ""}, "fr": {"intro": "Chaque année, le bureau publie ses comptes. Voici le bilan de l’exercice {exercice}, présenté à l’assemblée générale.", "remaining": "restent disponibles : ils financent la rentrée {suivant} et les cours du bac.", "directShare": "des dépenses sont allées directement aux élèves : cours, fournitures, transport et repas.", "remainingNone": "Les dépenses de l’exercice ont atteint ou dépassé les ressources : aucun montant ne reste disponible."}, "expenseGroups": [{"labelAr": "", "labelFr": "Cours et fournitures", "categoryIds": ["00000000-0000-7013-8000-000000000006"]}, {"labelAr": "", "labelFr": "Transport des enseignants et des élèves", "categoryIds": ["00000000-0000-7013-8000-000000000007"]}, {"labelAr": "", "labelFr": "Repas pendant les sessions", "categoryIds": ["00000000-0000-7013-8000-000000000008"]}, {"labelAr": "", "labelFr": "Fonctionnement, communication et frais", "categoryIds": ["00000000-0000-7013-8000-000000000011", "00000000-0000-7013-8000-000000000009", "00000000-0000-7013-8000-000000000010", "00000000-0000-7013-8000-000000000005"]}], "hiddenFunders": [], "directCategoryIds": ["00000000-0000-7013-8000-000000000006", "00000000-0000-7013-8000-000000000007", "00000000-0000-7013-8000-000000000008"]}'::jsonb,
    replace(replace(replace(replace(replace('{"ar": {"intro": "", "remaining": "", "directShare": "", "remainingNone": ""}, "fr": {"intro": "Chaque année, le bureau publie ses comptes. Voici le bilan de l’exercice @@L0@@, présenté à l’assemblée générale.", "remaining": "restent disponibles : ils financent la rentrée @@L1@@ et les cours du bac.", "directShare": "des dépenses sont allées directement aux élèves : cours, fournitures, transport et repas.", "remainingNone": "Les dépenses de l’exercice ont atteint ou dépassé les ressources : aucun montant ne reste disponible."}, "label": "@@L0@@", "income": {"parts": [{"amount": 25000, "labelAr": "منحة", "labelFr": "Subvention", "percent": 100}], "total": 25000}, "funders": [{"name": "[DÉMO] Bailleur fictif A", "logoUrl": "@@LOGO@@"}], "expenses": {"parts": [], "total": 0}, "languages": ["fr"], "remaining": 25000, "fiscalYear": @@FY0@@, "directShare": 0, "publishedOn": "@@TODAY@@", "donationCount": 0}', '@@L0@@', (demo_fiscal_year() - 1) || '-' || demo_fiscal_year()), '@@L1@@', demo_fiscal_year() || '-' || (demo_fiscal_year() + 1)), '@@FY0@@', (demo_fiscal_year() - 1)::text), '@@TODAY@@', current_date::text), '@@LOGO@@', (SELECT '/media/' || (v->>'key') FROM media m, jsonb_array_elements(m.variants) v WHERE m.id = demo_media('c9b11789dc852735b1c882bb8963ac3d.png', 'PARTNER_LOGO') AND v->>'format' = 'jpg' ORDER BY (v->>'width')::int DESC LIMIT 1))::jsonb,
    'PUBLISHED',
    1,
    '01a27292-0000-7000-8000-00000000de00',
    now(),
    '01a27292-0000-7000-8000-00000000de00',
    now())
ON CONFLICT DO NOTHING;
